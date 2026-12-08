import "server-only";

import { z } from "zod";

import { recordAudit } from "@/features/audit/log";
import { db } from "@/lib/db";
import { importMemberFeed, normalizeSourceUrl } from "@/lib/member-feed";

/**
 * Veille IA & dev pour l'Afrique.
 * Les sources sont choisies par l'équipe ; la collecte ne publie rien : chaque
 * article attend qu'un modérateur l'approuve avec une phrase d'impact rédigée
 * par l'équipe. Seuls les articles approuvés apparaissent dans le digest.
 */

/** Interrupteur général : collecte planifiée et rubrique du digest. */
export function watchEnabled(): boolean {
  return process.env.WATCH_ENABLED === "true";
}

/** Articles plus anciens ignorés à la collecte (évite d'inonder la file). */
export const WATCH_MAX_AGE_DAYS = 14;
/** Nombre maximal d'actualités par digest. */
export const WATCH_DIGEST_LIMIT = 5;
/**
 * Toutes les sources actives sont lues à chaque collecte quotidienne : le plafond
 * garantit qu'aucune n'attend plus que la fenêtre de fraîcheur.
 */
export const WATCH_MAX_ACTIVE_SOURCES = 30;
const TOO_MANY = `${WATCH_MAX_ACTIVE_SOURCES} sources actives au maximum : mettez-en une en pause d'abord.`;
const FAILURE = "Lecture du flux impossible. Vérifiez l'adresse du flux RSS ou Atom.";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/**
 * Texte brut lisible depuis un champ de flux : beaucoup de flux encodent leur HTML
 * (`&lt;img …&gt;`). On décode les entités puis on retire les balises ; l'affichage
 * React et l'e-mail ré-échappent ensuite le résultat.
 */
export function feedText(value: string, max: number): string {
  const decoded = value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const point = code[1].toLowerCase() === "x" ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
      return Number.isInteger(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
  return decoded.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

export const watchSourceSchema = z.object({
  name: z.string().trim().min(2, "Nom de la source : 2 caractères minimum.").max(80, "Nom de la source : 80 caractères maximum."),
  feedUrl: z.string().trim().min(1, "Adresse du flux requise.").max(2048),
});

export const watchImpactSchema = z
  .string()
  .trim()
  .min(20, "Expliquez en 20 caractères minimum pourquoi cette actualité compte.")
  .max(280, "Phrase d'impact : 280 caractères maximum.");

type Result = { ok: true } | { ok: false; error: string };

const DAY = 24 * 60 * 60 * 1000;
/** Tolérance d'horloge pour une date de publication légèrement dans le futur. */
const CLOCK_SKEW = 60 * 60 * 1000;

/** Un article n'est diffusable que s'il a une date de publication sûre et récente. */
export function isFresh(publishedAt: Date | null, now: Date): boolean {
  if (!publishedAt) return false;
  const time = publishedAt.getTime();
  return Number.isFinite(time) && time >= now.getTime() - WATCH_MAX_AGE_DAYS * DAY && time <= now.getTime() + CLOCK_SKEW;
}

export async function addWatchSource(actorId: string, input: { name: unknown; feedUrl: unknown }): Promise<Result> {
  const parsed = watchSourceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
  let feedUrl: string;
  try {
    feedUrl = normalizeSourceUrl(parsed.data.feedUrl, "feed");
  } catch {
    return { ok: false, error: "Adresse invalide : un lien https public vers un flux RSS ou Atom est attendu." };
  }
  const existing = await db.watchSource.findUnique({ where: { feedUrl }, select: { id: true } });
  if (existing) return { ok: false, error: "Cette source est déjà dans la liste." };
  if ((await db.watchSource.count({ where: { active: true } })) >= WATCH_MAX_ACTIVE_SOURCES) return { ok: false, error: TOO_MANY };
  await db.$transaction(async (tx) => {
    const source = await tx.watchSource.create({ data: { name: parsed.data.name, feedUrl, createdById: actorId } });
    await recordAudit({ actorId, action: "CREATE", entityType: "WATCH_SOURCE", entityId: source.id, after: { name: source.name, feedUrl } }, tx);
  });
  return { ok: true };
}

export async function setWatchSourceActive(actorId: string, id: string, active: boolean): Promise<Result> {
  if (active && (await db.watchSource.count({ where: { active: true } })) >= WATCH_MAX_ACTIVE_SOURCES) return { ok: false, error: TOO_MANY };
  return db.$transaction(async (tx): Promise<Result> => {
    const { count } = await tx.watchSource.updateMany({ where: { id }, data: { active } });
    if (!count) return { ok: false, error: "Source introuvable." };
    await recordAudit({ actorId, action: "UPDATE", entityType: "WATCH_SOURCE", entityId: id, after: { active } }, tx);
    return { ok: true };
  });
}

/**
 * Décision d'un modérateur. Seul un article encore en attente peut être traité :
 * deux modérateurs ne peuvent pas se contredire. Un article devenu trop ancien
 * (ou sans date sûre) ne peut plus être approuvé.
 */
export async function reviewWatchItem(
  actorId: string,
  id: string,
  decision: "approve" | "reject",
  impactInput?: unknown,
  now = new Date(),
): Promise<Result> {
  let impact: string | null = null;
  if (decision === "approve") {
    const parsed = watchImpactSchema.safeParse(impactInput);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Phrase d'impact invalide." };
    impact = parsed.data;
    const item = await db.watchItem.findUnique({ where: { id }, select: { publishedAt: true } });
    if (!item) return { ok: false, error: "Article introuvable." };
    if (!isFresh(item.publishedAt, now)) {
      return { ok: false, error: `Article de plus de ${WATCH_MAX_AGE_DAYS} jours : écartez-le plutôt.` };
    }
  }
  const status = decision === "approve" ? "APPROVED" : "REJECTED";
  return db.$transaction(async (tx): Promise<Result> => {
    const { count } = await tx.watchItem.updateMany({
      where: { id, status: "PENDING" },
      data: { status, impact, reviewedById: actorId, reviewedAt: now },
    });
    if (!count) return { ok: false, error: "Cet article a déjà été traité." };
    await recordAudit({ actorId, action: "UPDATE", entityType: "WATCH_ITEM", entityId: id, after: { status, impact } }, tx);
    return { ok: true };
  });
}

/** Lance `task` sur chaque élément, au plus `limit` à la fois. */
async function eachLimited<T>(values: T[], limit: number, task: (value: T) => Promise<void>) {
  let next = 0;
  const worker = async () => {
    while (next < values.length) await task(values[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker));
}

/**
 * Collecte planifiée : toutes les sources actives (plafonnées à
 * WATCH_MAX_ACTIVE_SOURCES), 5 lectures en parallèle. Seuls les articles datés
 * des 14 derniers jours entrent en file ; rien n'est publié.
 */
export async function syncWatchSources(now = new Date()) {
  const sources = await db.watchSource.findMany({
    where: { active: true },
    orderBy: { lastCheckedAt: { sort: "asc", nulls: "first" } },
    take: WATCH_MAX_ACTIVE_SOURCES,
  });
  let added = 0;
  let failed = 0;
  await eachLimited(sources, 5, async (source) => {
    try {
      const items = await importMemberFeed(source.feedUrl, "feed");
      const fresh = items.filter((item) => isFresh(item.publishedAt ? new Date(item.publishedAt) : null, now));
      const { count } = await db.watchItem.createMany({
        data: fresh.map((item) => ({
          sourceId: source.id,
          externalId: item.externalId,
          url: item.url,
          title: feedText(item.title, 200) || item.title,
          excerpt: feedText(item.summary, 500),
          publishedAt: new Date(item.publishedAt!),
        })),
        skipDuplicates: true,
      });
      added += count;
      await db.watchSource.update({ where: { id: source.id }, data: { lastCheckedAt: now, lastError: null } });
    } catch {
      failed += 1;
      await db.watchSource.update({ where: { id: source.id }, data: { lastCheckedAt: now, lastError: FAILURE } });
    }
  });
  return { checked: sources.length, added, failed };
}

export type DigestWatchItem = { id: string; title: string; url: string; impact: string; source: string };

/**
 * Actualités approuvées pas encore envoyées et toujours récentes, pour le digest
 * (vide si la veille est désactivée). Une approbation tardive part au digest suivant.
 */
export async function digestWatchItems(now = new Date()): Promise<DigestWatchItem[]> {
  if (!watchEnabled()) return [];
  const rows = await db.watchItem.findMany({
    where: {
      status: "APPROVED",
      digestedAt: null,
      publishedAt: { gte: new Date(now.getTime() - WATCH_MAX_AGE_DAYS * DAY), lte: new Date(now.getTime() + CLOCK_SKEW) },
    },
    orderBy: { reviewedAt: "desc" },
    take: WATCH_DIGEST_LIMIT,
    select: { id: true, title: true, url: true, impact: true, source: { select: { name: true } } },
  });
  return rows.map((row) => ({ id: row.id, title: row.title, url: row.url, impact: row.impact ?? "", source: row.source.name }));
}

/** Marque les actualités comme envoyées : elles ne repartiront pas. */
export async function markWatchItemsDigested(ids: string[], now = new Date()) {
  if (ids.length === 0) return;
  await db.watchItem.updateMany({ where: { id: { in: ids }, digestedAt: null }, data: { digestedAt: now } });
}
