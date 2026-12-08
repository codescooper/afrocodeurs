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
const SOURCES_PER_RUN = 10;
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
  const source = await db.watchSource.create({ data: { name: parsed.data.name, feedUrl, createdById: actorId } });
  await recordAudit({ actorId, action: "CREATE", entityType: "WATCH_SOURCE", entityId: source.id, after: { name: source.name, feedUrl } });
  return { ok: true };
}

export async function setWatchSourceActive(actorId: string, id: string, active: boolean): Promise<Result> {
  const { count } = await db.watchSource.updateMany({ where: { id }, data: { active } });
  if (!count) return { ok: false, error: "Source introuvable." };
  await recordAudit({ actorId, action: "UPDATE", entityType: "WATCH_SOURCE", entityId: id, after: { active } });
  return { ok: true };
}

/**
 * Décision d'un modérateur. Seul un article encore en attente peut être traité :
 * deux modérateurs ne peuvent pas se contredire.
 */
export async function reviewWatchItem(
  actorId: string,
  id: string,
  decision: "approve" | "reject",
  impactInput?: unknown,
): Promise<Result> {
  let impact: string | null = null;
  if (decision === "approve") {
    const parsed = watchImpactSchema.safeParse(impactInput);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Phrase d'impact invalide." };
    impact = parsed.data;
  }
  const status = decision === "approve" ? "APPROVED" : "REJECTED";
  const { count } = await db.watchItem.updateMany({
    where: { id, status: "PENDING" },
    data: { status, impact, reviewedById: actorId, reviewedAt: new Date() },
  });
  if (!count) return { ok: false, error: "Cet article a déjà été traité." };
  await recordAudit({ actorId, action: "UPDATE", entityType: "WATCH_ITEM", entityId: id, after: { status, impact } });
  return { ok: true };
}

/** Collecte planifiée : quelques sources actives, les moins récemment lues d'abord. */
export async function syncWatchSources(now = new Date()) {
  const sources = await db.watchSource.findMany({
    where: { active: true },
    orderBy: { lastCheckedAt: { sort: "asc", nulls: "first" } },
    take: SOURCES_PER_RUN,
  });
  const oldest = now.getTime() - WATCH_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
  let added = 0;
  let failed = 0;
  for (const source of sources) {
    try {
      const items = await importMemberFeed(source.feedUrl, "feed");
      const fresh = items.filter((item) => !item.publishedAt || Date.parse(item.publishedAt) >= oldest);
      const { count } = await db.watchItem.createMany({
        data: fresh.map((item) => ({
          sourceId: source.id,
          externalId: item.externalId,
          url: item.url,
          title: feedText(item.title, 200) || item.title,
          excerpt: feedText(item.summary, 500),
          publishedAt: item.publishedAt ? new Date(item.publishedAt) : null,
        })),
        skipDuplicates: true,
      });
      added += count;
      await db.watchSource.update({ where: { id: source.id }, data: { lastCheckedAt: now, lastError: null } });
    } catch {
      failed += 1;
      await db.watchSource.update({ where: { id: source.id }, data: { lastCheckedAt: now, lastError: FAILURE } });
    }
  }
  return { checked: sources.length, added, failed };
}

export type DigestWatchItem = { title: string; url: string; impact: string; source: string };

/** Actualités approuvées depuis `since`, pour le digest (vide si la veille est désactivée). */
export async function digestWatchItems(since: Date): Promise<DigestWatchItem[]> {
  if (!watchEnabled()) return [];
  const rows = await db.watchItem.findMany({
    where: { status: "APPROVED", reviewedAt: { gte: since } },
    orderBy: { reviewedAt: "desc" },
    take: WATCH_DIGEST_LIMIT,
    select: { title: true, url: true, impact: true, source: { select: { name: true } } },
  });
  return rows.map((row) => ({ title: row.title, url: row.url, impact: row.impact ?? "", source: row.source.name }));
}
