import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { orNull, uniqueSlug } from "@/lib/utils";
import { invalidMessage } from "@/lib/guard";
import { knowledgeSchema } from "@/lib/validators";
import { notify } from "@/features/notifications/notify";
import { award } from "@/features/reputation/award";
import { recordAudit } from "@/features/audit/log";

/**
 * Règles métier des ressources (articles, tutoriels…), partagées entre les
 * Server Actions du site et le serveur MCP. Les appelants vérifient l'identité
 * et les droits (guard() ou jeton d'accès) avant d'appeler ces fonctions.
 */

export type KnowledgeResult =
  | { ok: true; id: string; slug: string; status: string }
  | { ok: false; error: string };

type AuditOrigin = { via?: "web" | "mcp"; tokenId?: string };

function auditMetadata(origin?: AuditOrigin): Prisma.InputJsonValue | undefined {
  if (!origin?.via || origin.via === "web") return undefined;
  return { via: origin.via, ...(origin.tokenId ? { tokenId: origin.tokenId } : {}) };
}

function revalidateKnowledge(slug?: string) {
  if (slug) revalidatePath(`/knowledge/${slug}`);
  revalidatePath("/knowledge");
  revalidatePath("/dashboard/contributions");
}

export async function createKnowledge(
  authorId: string,
  input: Record<string, unknown>,
  opts: { submit: boolean; communityId?: string | null; origin?: AuditOrigin },
): Promise<KnowledgeResult> {
  const parsed = knowledgeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: invalidMessage(parsed.error) };

  const d = parsed.data;
  const slug = await uniqueSlug(d.title, "ressource", async (s) =>
    Boolean(await db.knowledge.findUnique({ where: { slug: s }, select: { id: true } })),
  );

  try {
    const knowledge = await db.knowledge.create({
      data: {
        title: d.title,
        slug,
        summary: orNull(d.summary),
        content: d.content,
        type: d.type,
        language: d.language,
        level: orNull(d.level),
        externalUrl: orNull(d.externalUrl),
        provider: orNull(d.provider),
        durationMinutes: d.durationMinutes ?? null,
        isFree: d.isFree,
        status: opts.submit ? "SUBMITTED" : "DRAFT",
        authorId,
        communityId: opts.communityId ?? null,
      },
    });
    await recordAudit({
      actorId: authorId,
      action: "CREATE",
      entityType: "KNOWLEDGE",
      entityId: knowledge.id,
      after: { title: knowledge.title, content: knowledge.content, status: knowledge.status },
      metadata: auditMetadata(opts.origin),
    });
    revalidateKnowledge();
    return { ok: true, id: knowledge.id, slug, status: knowledge.status };
  } catch (error) {
    console.error("knowledge creation failed", error);
    return {
      ok: false,
      error:
        "La ressource n’a pas pu être enregistrée. Vos informations sont conservées à l’écran : réessayez dans un instant ou contactez l’équipe.",
    };
  }
}

/**
 * Modifie une ressource de son auteur tant qu'elle n'est pas publiée
 * (brouillon, soumise ou refusée). Le champ `submit` choisit le nouveau statut.
 */
export async function updateOwnKnowledge(
  authorId: string,
  id: string,
  input: Record<string, unknown>,
  opts: { submit: boolean; origin?: AuditOrigin },
): Promise<KnowledgeResult> {
  const existing = await db.knowledge.findUnique({
    where: { id },
    select: {
      authorId: true, status: true, slug: true, title: true, summary: true, content: true, type: true,
      language: true, level: true, externalUrl: true, provider: true, durationMinutes: true, isFree: true,
    },
  });
  if (!existing || existing.authorId !== authorId) return { ok: false, error: "Ressource introuvable." };
  if (existing.status === "PUBLISHED" || existing.status === "ARCHIVED") {
    return { ok: false, error: "Une ressource publiée ou archivée ne se modifie pas ici." };
  }

  const merged = {
    title: existing.title,
    summary: existing.summary ?? undefined,
    content: existing.content,
    type: existing.type,
    language: existing.language,
    level: existing.level ?? undefined,
    externalUrl: existing.externalUrl ?? "",
    provider: existing.provider ?? undefined,
    durationMinutes: existing.durationMinutes ?? undefined,
    isFree: existing.isFree,
    ...input,
  };
  const parsed = knowledgeSchema.safeParse(merged);
  if (!parsed.success) return { ok: false, error: invalidMessage(parsed.error) };
  const d = parsed.data;
  const status = opts.submit ? "SUBMITTED" : "DRAFT";

  const result = await db.knowledge.updateMany({
    where: { id, authorId, status: { in: ["DRAFT", "SUBMITTED", "REJECTED"] } },
    data: {
      title: d.title,
      summary: orNull(d.summary),
      content: d.content,
      type: d.type,
      language: d.language,
      level: orNull(d.level),
      externalUrl: orNull(d.externalUrl),
      provider: orNull(d.provider),
      durationMinutes: d.durationMinutes ?? null,
      isFree: d.isFree,
      status,
    },
  });
  if (result.count === 0) return { ok: false, error: "La ressource vient de changer d’état ; relisez-la avant de réessayer." };

  await recordAudit({
    actorId: authorId,
    action: "UPDATE",
    entityType: "KNOWLEDGE",
    entityId: id,
    before: { title: existing.title, content: existing.content, status: existing.status },
    after: { title: d.title, content: d.content, status },
    metadata: auditMetadata(opts.origin),
  });
  revalidateKnowledge(existing.slug);
  return { ok: true, id, slug: existing.slug, status };
}

/** Publier ou refuser une ressource soumise (modérateurs). */
export async function moderateKnowledge(
  moderatorId: string,
  id: string,
  decision: "publish" | "reject",
  opts?: { origin?: AuditOrigin },
): Promise<KnowledgeResult> {
  const item = await db.knowledge.findUnique({
    where: { id },
    select: { authorId: true, title: true, slug: true, status: true },
  });
  if (!item) return { ok: false, error: "Ressource introuvable." };

  const now = new Date();
  const status = decision === "publish" ? "PUBLISHED" : "REJECTED";
  const result = await db.knowledge.updateMany({
    where: { id, status: "SUBMITTED" },
    data: decision === "publish" ? { status, publishedAt: now, lastVerifiedAt: now } : { status },
  });
  if (result.count === 0) return { ok: false, error: "Seule une ressource soumise peut être modérée." };

  if (decision === "publish") {
    await notify({
      userId: item.authorId,
      actorId: moderatorId,
      type: "KNOWLEDGE_PUBLISHED",
      title: "Ta ressource a été publiée 🎉",
      body: `« ${item.title} » est désormais visible par la communauté.`,
      link: `/knowledge/${item.slug}`,
    });
    await award(item.authorId, "KNOWLEDGE_PUBLISHED", { type: "KNOWLEDGE", id });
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

  await recordAudit({
    actorId: moderatorId,
    action: "UPDATE",
    entityType: "KNOWLEDGE",
    entityId: id,
    before: { status: item.status },
    after: { status },
    metadata: auditMetadata(opts?.origin),
  });
  revalidateKnowledge(item.slug);
  return { ok: true, id, slug: item.slug, status };
}
