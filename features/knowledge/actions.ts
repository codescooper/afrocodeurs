"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { db } from "@/lib/db";
import { guard } from "@/lib/guard";
import { awardVote } from "@/features/reputation/award";
import { communityIdForMember } from "@/features/communities/posting";
import { hasRank } from "@/lib/permissions";
import { createKnowledge, moderateKnowledge, setKnowledgeCover, submitOwnDraft } from "@/features/knowledge/service";

export type KnowledgeFormState = { error?: string; createdSlug?: string } | undefined;

/**
 * Création d'une ressource (Sprint 4). Selon le bouton : brouillon (DRAFT)
 * ou soumission à validation (SUBMITTED). Réservé aux contributeurs.
 */
export async function createKnowledgeAction(
  _prev: KnowledgeFormState,
  formData: FormData,
): Promise<KnowledgeFormState> {
  const g = await guard({
    permission: "knowledge:create",
    verified: true,
    messages: { forbidden: "Réservé aux contributeurs." },
  });
  if (!g.ok) return { error: g.error };

  const communityId = await communityIdForMember(g.user.id, formData.get("communityId"));
  const result = await createKnowledge(
    g.user.id,
    {
      title: formData.get("title"),
      summary: formData.get("summary") || undefined,
      content: formData.get("content"),
      type: formData.get("type"),
      language: formData.get("language") || "fr",
      level: formData.get("level") || undefined,
      theme: formData.get("theme") || undefined,
      externalUrl: formData.get("externalUrl") || "",
      coverImageUrl: formData.get("coverImageUrl") || "",
      provider: formData.get("provider") || undefined,
      durationMinutes: formData.get("durationMinutes") || undefined,
      isFree: formData.get("isFree") === "true",
    },
    { submit: formData.get("intent") === "submit", communityId },
  );
  return result.ok ? { createdSlug: result.slug } : { error: result.error };
}

export type SubmitDraftState = { error?: string } | undefined;

/** Soumission à validation d'un brouillon depuis sa page, par son auteur. */
export async function submitKnowledgeDraftAction(
  _prev: SubmitDraftState,
  formData: FormData,
): Promise<SubmitDraftState> {
  const g = await guard({
    permission: "knowledge:create",
    verified: true,
    messages: { forbidden: "Réservé aux contributeurs." },
  });
  if (!g.ok) return { error: g.error };

  const id = formData.get("id");
  const version = formData.get("updatedAt");
  if (typeof id !== "string" || typeof version !== "string") return { error: "Requête invalide." };
  const expectedUpdatedAt = new Date(version);
  if (Number.isNaN(expectedUpdatedAt.getTime())) return { error: "Requête invalide." };

  const result = await submitOwnDraft(g.user.id, id, { expectedUpdatedAt });
  if (!result.ok) return { error: result.error };
  redirect(`/knowledge/${result.slug}?soumission=ok`);
}

/** Booster une ressource publiée — un seul boost par membre, retirable. */
export async function boostKnowledgeAction(formData: FormData): Promise<void> {
  const g = await guard({ permission: "content:vote", verified: true });
  if (!g.ok) return;

  const id = formData.get("id");
  const slug = formData.get("slug");
  if (typeof id !== "string" || typeof slug !== "string") return;

  const resource = await db.knowledge.findUnique({
    where: { id, status: "PUBLISHED" },
    select: { authorId: true },
  });
  if (!resource) return;

  const key = {
    userId: g.user.id,
    targetType: "KNOWLEDGE" as const,
    targetId: id,
  };
  const existing = await db.vote.findUnique({
    where: { userId_targetType_targetId: key },
  });

  if (existing) {
    await db.vote.delete({ where: { id: existing.id } });
  } else {
    await db.vote.create({ data: { ...key, value: "UP" } });
  }

  if (resource.authorId !== g.user.id) {
    await awardVote(resource.authorId, existing ? -1 : 1, {
      type: "KNOWLEDGE",
      id,
    });
  }

  revalidatePath(`/knowledge/${slug}`);
  revalidatePath("/knowledge");
}

/** Modération d'une ressource soumise (Sprint 4 / 8) : publier ou rejeter. */
export async function moderateKnowledgeAction(
  formData: FormData,
): Promise<void> {
  const g = await guard({ permission: "content:validate" });
  if (!g.ok) return;

  const id = formData.get("id");
  const decision = formData.get("decision");
  if (typeof id !== "string") return;
  if (decision !== "publish" && decision !== "reject") return;

  // La décision porte toujours sur la version affichée au modérateur.
  const reviewed = formData.get("updatedAt");
  if (typeof reviewed !== "string" || !reviewed) return;
  const expectedUpdatedAt = new Date(reviewed);
  if (Number.isNaN(expectedUpdatedAt.getTime())) return;

  const result = await moderateKnowledge(g.user.id, id, decision, { expectedUpdatedAt });
  if (!result.ok) {
    // Conflit (ressource modifiée depuis la relecture) : on rafraîchit les listes
    // et on renvoie le modérateur sur la nouvelle version avec un message.
    revalidatePath("/admin");
    revalidatePath("/knowledge");
    const slug = formData.get("slug");
    if (typeof slug === "string" && slug) {
      revalidatePath(`/knowledge/${slug}`);
      redirect(`/knowledge/${slug}?moderation=conflit`);
    }
  }
}

export type CoverFormState = { error?: string; success?: boolean } | undefined;

/** Ajoute, remplace ou retire la couverture d'une ressource (auteur ou modérateur). */
export async function setKnowledgeCoverAction(
  _prev: CoverFormState,
  formData: FormData,
): Promise<CoverFormState> {
  const g = await guard({ verified: true });
  if (!g.ok) return { error: g.error };

  const id = formData.get("id");
  const cover = formData.get("coverImageUrl");
  const version = formData.get("updatedAt");
  if (typeof id !== "string" || typeof cover !== "string" || typeof version !== "string") {
    return { error: "Requête invalide." };
  }
  const expectedUpdatedAt = new Date(version);
  if (Number.isNaN(expectedUpdatedAt.getTime())) return { error: "Requête invalide." };

  const result = await setKnowledgeCover(
    { id: g.user.id, isStaff: hasRank(g.user.role, "MODERATOR") },
    id,
    cover.trim() || null,
    { expectedUpdatedAt },
  );
  return result.ok ? { success: true } : { error: result.error };
}
