import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { orNull, uniqueSlug } from "@/lib/utils";
import { invalidMessage } from "@/lib/guard";
import { isTheme } from "@/lib/themes";
import { knowledgeSchema } from "@/lib/validators";
import { notify } from "@/features/notifications/notify";
import { award } from "@/features/reputation/award";
import { recordAudit } from "@/features/audit/log";
import { COVER_URL_ERROR, isUploadedImageUrl } from "@/lib/cover";

/**
 * Règles métier des ressources (articles, tutoriels…), partagées entre les
 * Server Actions du site et le serveur MCP. Les appelants vérifient l'identité
 * et les droits (guard() ou jeton d'accès) avant d'appeler ces fonctions.
 *
 * La mutation et son entrée d'audit sont écrites dans la même transaction ;
 * les effets secondaires (notification, réputation, cache) suivent et un échec
 * de leur part est journalisé sans annuler une action déjà appliquée.
 */

export type KnowledgeResult =
  | { ok: true; id: string; slug: string; status: string; updatedAt: Date; duplicate?: boolean }
  | { ok: false; error: string };

type AuditOrigin = { via?: "web" | "mcp"; tokenId?: string };

const EDITABLE_FIELDS = [
  "title", "summary", "content", "type", "language", "level", "theme", "externalUrl", "coverImageUrl", "provider", "durationMinutes", "isFree",
] as const;
const SLUG_ATTEMPTS = 3;

function auditMetadata(origin?: AuditOrigin): Prisma.InputJsonValue | undefined {
  if (!origin?.via || origin.via === "web") return undefined;
  return { via: origin.via, ...(origin.tokenId ? { tokenId: origin.tokenId } : {}) };
}

/**
 * Prochaine valeur de `updatedAt`, strictement postérieure à la précédente :
 * deux écritures dans la même milliseconde ne peuvent pas produire la même
 * version, donc une écriture conditionnée à l'ancienne version échoue toujours.
 */
export function nextVersion(previous: Date): Date {
  return new Date(Math.max(Date.now(), previous.getTime() + 1));
}

/**
 * Compte une vue d'une ressource publiée sans changer sa version : `updatedAt`
 * sert de jeton de concurrence (couverture, édition, modération), et Prisma le
 * réécrit à chaque `update`. Une simple visite invaliderait sinon la version
 * que la page vient de lire, et tout enregistrement depuis la page échouerait.
 */
export async function recordKnowledgeView(id: string): Promise<void> {
  await db.$executeRaw`UPDATE "Knowledge" SET "views" = "views" + 1 WHERE "id" = ${id} AND "status" = 'PUBLISHED'`;
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002";
}

async function afterCommit(label: string, work: () => Promise<unknown>) {
  try {
    await work();
  } catch (error) {
    console.error(`knowledge ${label} follow-up failed`, error);
  }
}

function revalidateKnowledge(slug?: string) {
  if (slug) revalidatePath(`/knowledge/${slug}`);
  revalidatePath("/knowledge");
  revalidatePath("/dashboard/contributions");
}

export async function createKnowledge(
  authorId: string,
  input: Record<string, unknown>,
  opts: {
    submit: boolean;
    communityId?: string | null;
    origin?: AuditOrigin;
    /** Renvoie la ressource identique (titre, contenu, statut) créée dans cette fenêtre au lieu de la recréer. */
    dedupeWindowMs?: number;
  },
): Promise<KnowledgeResult> {
  const parsed = knowledgeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: invalidMessage(parsed.error) };
  const d = parsed.data;
  if (d.coverImageUrl && !isUploadedImageUrl(d.coverImageUrl)) return { ok: false, error: COVER_URL_ERROR };

  for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt++) {
    const slug = await uniqueSlug(d.title, "ressource", async (s) =>
      Boolean(await db.knowledge.findUnique({ where: { slug: s }, select: { id: true } })),
    );
    try {
      const outcome = await db.$transaction(async (tx) => {
        if (opts.dedupeWindowMs) {
          // Verrou par membre : deux nouvelles tentatives simultanées ne créent pas de doublon.
          await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${authorId} FOR UPDATE`;
          const same = await tx.knowledge.findFirst({
            where: {
              authorId,
              title: d.title,
              content: d.content,
              summary: orNull(d.summary),
              type: d.type,
              language: d.language,
              externalUrl: orNull(d.externalUrl),
              coverImageUrl: orNull(d.coverImageUrl),
              // Tous statuts : une ressource déjà modérée reste reconnue lors d'un nouvel essai.
              createdAt: { gte: new Date(Date.now() - opts.dedupeWindowMs) },
            },
            orderBy: { createdAt: "desc" },
          });
          if (same) return { knowledge: same, duplicate: true };
        }
        const created = await tx.knowledge.create({
          data: {
            title: d.title,
            slug,
            summary: orNull(d.summary),
            content: d.content,
            type: d.type,
            language: d.language,
            level: orNull(d.level),
            theme: orNull(d.theme),
            externalUrl: orNull(d.externalUrl),
            coverImageUrl: orNull(d.coverImageUrl),
            provider: orNull(d.provider),
            durationMinutes: d.durationMinutes ?? null,
            isFree: d.isFree,
            status: opts.submit ? "SUBMITTED" : "DRAFT",
            authorId,
            communityId: opts.communityId ?? null,
          },
        });
        await recordAudit(
          {
            actorId: authorId,
            action: "CREATE",
            entityType: "KNOWLEDGE",
            entityId: created.id,
            after: { title: created.title, content: created.content, status: created.status },
            metadata: auditMetadata(opts.origin),
          },
          tx,
        );
        return { knowledge: created, duplicate: false };
      });
      const { knowledge, duplicate } = outcome;
      if (!duplicate) await afterCommit("create", async () => revalidateKnowledge());
      return {
        ok: true,
        id: knowledge.id,
        slug: knowledge.slug,
        status: knowledge.status,
        updatedAt: knowledge.updatedAt,
        ...(duplicate ? { duplicate: true } : {}),
      };
    } catch (error) {
      // Deux créations simultanées du même titre : on retente avec un nouveau slug.
      if (isUniqueViolation(error) && attempt < SLUG_ATTEMPTS - 1) continue;
      console.error("knowledge creation failed", error);
      break;
    }
  }
  return {
    ok: false,
    error:
      "La ressource n’a pas pu être enregistrée. Vos informations sont conservées à l’écran : réessayez dans un instant ou contactez l’équipe.",
  };
}

/**
 * Modifie une ressource de son auteur tant qu'elle n'est pas publiée
 * (brouillon, soumise ou refusée). Seuls les champs fournis sont écrits, et
 * l'écriture est refusée si la ressource a changé depuis sa lecture.
 */
export async function updateOwnKnowledge(
  authorId: string,
  id: string,
  input: Record<string, unknown>,
  opts: { submit: boolean; origin?: AuditOrigin; expectedUpdatedAt?: Date },
): Promise<KnowledgeResult> {
  const existing = await db.knowledge.findUnique({
    where: { id },
    select: {
      authorId: true, status: true, slug: true, updatedAt: true, title: true, summary: true, content: true, type: true,
      language: true, level: true, theme: true, externalUrl: true, provider: true, durationMinutes: true, isFree: true,
    },
  });
  if (!existing || existing.authorId !== authorId) return { ok: false, error: "Ressource introuvable." };
  if (existing.status === "PUBLISHED" || existing.status === "ARCHIVED") {
    return { ok: false, error: "Une ressource publiée ou archivée ne se modifie pas ici." };
  }
  if (opts.expectedUpdatedAt && existing.updatedAt.getTime() !== opts.expectedUpdatedAt.getTime()) {
    return { ok: false, error: "La ressource a changé depuis ta lecture : relis-la avant de la modifier." };
  }

  const supplied = EDITABLE_FIELDS.filter((key) => input[key] !== undefined);
  const merged = {
    title: existing.title,
    summary: existing.summary ?? undefined,
    content: existing.content,
    type: existing.type,
    language: existing.language,
    level: existing.level ?? undefined,
    theme: isTheme(existing.theme) ? existing.theme : undefined,
    // Un lien déjà enregistré n'est revalidé que s'il est modifié (anciennes règles plus souples).
    externalUrl: "",
    coverImageUrl: "",
    provider: existing.provider ?? undefined,
    durationMinutes: existing.durationMinutes ?? undefined,
    isFree: existing.isFree,
    ...Object.fromEntries(supplied.map((key) => [key, input[key]])),
  };
  const parsed = knowledgeSchema.safeParse(merged);
  if (!parsed.success) return { ok: false, error: invalidMessage(parsed.error) };
  const d = parsed.data;
  if (supplied.includes("coverImageUrl") && d.coverImageUrl && !isUploadedImageUrl(d.coverImageUrl)) {
    return { ok: false, error: COVER_URL_ERROR };
  }
  const normalized: Record<(typeof EDITABLE_FIELDS)[number], unknown> = {
    title: d.title,
    summary: orNull(d.summary),
    content: d.content,
    type: d.type,
    language: d.language,
    level: orNull(d.level),
    theme: orNull(d.theme),
    externalUrl: orNull(d.externalUrl),
    coverImageUrl: orNull(d.coverImageUrl),
    provider: orNull(d.provider),
    durationMinutes: d.durationMinutes ?? null,
    isFree: d.isFree,
  };
  const status = opts.submit ? "SUBMITTED" : "DRAFT";
  const data = {
    ...Object.fromEntries(supplied.map((key) => [key, normalized[key]])),
    status,
    updatedAt: nextVersion(existing.updatedAt),
  } as Prisma.KnowledgeUpdateManyMutationInput;

  const updated = await db.$transaction(async (tx) => {
    const result = await tx.knowledge.updateMany({
      where: { id, authorId, updatedAt: existing.updatedAt, status: { in: ["DRAFT", "SUBMITTED", "REJECTED"] } },
      data,
    });
    if (result.count === 0) return null;
    await recordAudit(
      {
        actorId: authorId,
        action: "UPDATE",
        entityType: "KNOWLEDGE",
        entityId: id,
        before: { title: existing.title, content: existing.content, status: existing.status },
        after: { title: d.title, content: d.content, status },
        metadata: auditMetadata(opts.origin),
      },
      tx,
    );
    return tx.knowledge.findUnique({ where: { id }, select: { updatedAt: true } });
  });
  if (!updated) return { ok: false, error: "La ressource vient de changer ; relis-la avant de réessayer." };

  await afterCommit("update", async () => revalidateKnowledge(existing.slug));
  return { ok: true, id, slug: existing.slug, status, updatedAt: updated.updatedAt };
}

/**
 * Envoie en relecture un brouillon de son auteur, sans le modifier. Seule la
 * version lue par l'auteur (`expectedUpdatedAt`) part en relecture, et le
 * contenu doit respecter les règles de création.
 */
export async function submitOwnDraft(
  authorId: string,
  id: string,
  opts: { expectedUpdatedAt: Date; origin?: AuditOrigin },
): Promise<KnowledgeResult> {
  const current = await db.knowledge.findUnique({ where: { id }, select: { authorId: true, status: true } });
  if (!current || current.authorId !== authorId) return { ok: false, error: "Ressource introuvable." };
  if (current.status !== "DRAFT") return { ok: false, error: "Seul un brouillon peut être soumis à validation." };
  return updateOwnKnowledge(authorId, id, {}, { submit: true, ...opts });
}

/**
 * Publier ou refuser une ressource soumise (modérateurs). Avec
 * `expectedUpdatedAt`, la décision ne s'applique qu'à la version relue : une
 * modification de l'auteur entre la relecture et la décision la fait échouer.
 */
export async function moderateKnowledge(
  moderatorId: string,
  id: string,
  decision: "publish" | "reject",
  opts?: { origin?: AuditOrigin; expectedUpdatedAt?: Date },
): Promise<KnowledgeResult> {
  const item = await db.knowledge.findUnique({
    where: { id },
    select: { authorId: true, title: true, slug: true, status: true, updatedAt: true },
  });
  if (!item) return { ok: false, error: "Ressource introuvable." };
  if (opts?.expectedUpdatedAt && item.updatedAt.getTime() !== opts.expectedUpdatedAt.getTime()) {
    return { ok: false, error: "L’auteur a modifié la ressource depuis ta relecture : relis la nouvelle version." };
  }

  const now = new Date();
  const status = decision === "publish" ? "PUBLISHED" : "REJECTED";
  const applied = await db.$transaction(async (tx) => {
    const result = await tx.knowledge.updateMany({
      where: { id, status: "SUBMITTED", updatedAt: item.updatedAt },
      data:
        decision === "publish"
          ? { status, publishedAt: now, lastVerifiedAt: now, updatedAt: nextVersion(item.updatedAt) }
          : { status, updatedAt: nextVersion(item.updatedAt) },
    });
    if (result.count === 0) return null;
    await recordAudit(
      {
        actorId: moderatorId,
        action: "UPDATE",
        entityType: "KNOWLEDGE",
        entityId: id,
        before: { status: item.status },
        after: { status },
        metadata: auditMetadata(opts?.origin),
      },
      tx,
    );
    return tx.knowledge.findUnique({ where: { id }, select: { updatedAt: true } });
  });
  if (!applied) return { ok: false, error: "Seule une ressource soumise, inchangée depuis sa lecture, peut être modérée." };

  await afterCommit("moderation notification", async () => {
    if (decision === "publish") {
      await notify({
        userId: item.authorId,
        actorId: moderatorId,
        type: "KNOWLEDGE_PUBLISHED",
        title: "Ta ressource a été publiée 🎉",
        body: `« ${item.title} » est désormais visible par la communauté.`,
        link: `/knowledge/${item.slug}`,
      });
    } else {
      await notify({
        userId: item.authorId,
        actorId: moderatorId,
        type: "KNOWLEDGE_REJECTED",
        title: "Ta ressource n'a pas été retenue",
        body: `« ${item.title} » n'a pas été publiée. Tu peux la retravailler et la soumettre à nouveau.`,
        link: "/dashboard/contributions",
      });
    }
  });
  // La réputation ne dépend pas du succès de la notification.
  if (decision === "publish") {
    await afterCommit("moderation reward", async () => award(item.authorId, "KNOWLEDGE_PUBLISHED", { type: "KNOWLEDGE", id }));
  }
  await afterCommit("moderation revalidate", async () => revalidateKnowledge(item.slug));
  return { ok: true, id, slug: item.slug, status, updatedAt: applied.updatedAt };
}

/**
 * Change ou retire l'image de couverture, quel que soit le statut : l'auteur
 * ou un modérateur peut habiller une ressource déjà publiée sans la renvoyer
 * en relecture (seule une image téléversée sur la plateforme est acceptée).
 */
export async function setKnowledgeCover(
  actor: { id: string; isStaff: boolean },
  id: string,
  coverImageUrl: string | null,
  opts?: { origin?: AuditOrigin; expectedUpdatedAt?: Date },
): Promise<KnowledgeResult> {
  if (coverImageUrl && (coverImageUrl.length > 500 || !isUploadedImageUrl(coverImageUrl))) {
    return { ok: false, error: COVER_URL_ERROR };
  }
  const existing = await db.knowledge.findUnique({
    where: { id },
    select: { authorId: true, slug: true, status: true, updatedAt: true, coverImageUrl: true },
  });
  if (!existing || (existing.authorId !== actor.id && !actor.isStaff)) return { ok: false, error: "Ressource introuvable." };
  if (opts?.expectedUpdatedAt && existing.updatedAt.getTime() !== opts.expectedUpdatedAt.getTime()) {
    return { ok: false, error: "La ressource a changé depuis ta lecture : relis-la avant de la modifier." };
  }

  const updated = await db.$transaction(async (tx) => {
    const result = await tx.knowledge.updateMany({
      where: { id, updatedAt: existing.updatedAt },
      data: { coverImageUrl, updatedAt: nextVersion(existing.updatedAt) },
    });
    if (result.count === 0) return null;
    await recordAudit(
      {
        actorId: actor.id,
        action: "UPDATE",
        entityType: "KNOWLEDGE",
        entityId: id,
        before: { coverImageUrl: existing.coverImageUrl },
        after: { coverImageUrl },
        metadata: auditMetadata(opts?.origin),
      },
      tx,
    );
    return tx.knowledge.findUnique({ where: { id }, select: { updatedAt: true } });
  });
  if (!updated) return { ok: false, error: "La ressource vient de changer ; relis-la avant de réessayer." };

  await afterCommit("cover", async () => revalidateKnowledge(existing.slug));
  return { ok: true, id, slug: existing.slug, status: existing.status, updatedAt: updated.updatedAt };
}
