"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { guard } from "@/lib/guard";
import { hasRank } from "@/lib/permissions";
import { isTheme } from "@/lib/themes";
import { recordAudit } from "@/features/audit/log";
import { nextVersion } from "@/features/knowledge/service";

export type ThemeState = { error?: string; success?: boolean } | undefined;

/** Classe un problème, une ressource ou un défi existant (auteur ou modérateur). */
export async function setThemeAction(_: ThemeState, formData: FormData): Promise<ThemeState> {
  const g = await guard({ verified: true });
  if (!g.ok) return { error: g.error };
  const type = formData.get("entityType");
  const id = formData.get("entityId");
  const theme = formData.get("theme");
  if ((type !== "PROBLEM" && type !== "KNOWLEDGE" && type !== "CHALLENGE") || typeof id !== "string") return { error: "Requête invalide." };
  if (!isTheme(theme)) return { error: "Choisissez un thème de la liste." };

  const isStaff = hasRank(g.user.role, "MODERATOR");
  let path: string;
  let before: string | null;
  if (type === "PROBLEM") {
    const item = await db.problem.findUnique({ where: { id }, select: { createdById: true, slug: true, theme: true } });
    if (!item || (item.createdById !== g.user.id && !isStaff)) return { error: "Action non autorisée." };
    await db.problem.update({ where: { id }, data: { theme } });
    before = item.theme;
    path = "/explorer";
    revalidatePath(`${path}/${item.slug}`);
  } else if (type === "CHALLENGE") {
    const item = await db.challenge.findUnique({ where: { id }, select: { authorId: true, slug: true, theme: true } });
    if (!item || (item.authorId !== g.user.id && !isStaff)) return { error: "Action non autorisée." };
    await db.challenge.update({ where: { id }, data: { theme } });
    before = item.theme;
    path = "/challenges";
    revalidatePath(`${path}/${item.slug}`);
  } else {
    const item = await db.knowledge.findUnique({ where: { id }, select: { authorId: true, slug: true, theme: true, updatedAt: true } });
    if (!item || (item.authorId !== g.user.id && !isStaff)) return { error: "Action non autorisée." };
    // Même règle que les autres éditions : la version reste strictement croissante.
    await db.knowledge.update({ where: { id }, data: { theme, updatedAt: nextVersion(item.updatedAt) } });
    before = item.theme;
    path = "/knowledge";
    revalidatePath(`${path}/${item.slug}`);
  }
  await recordAudit({ actorId: g.user.id, action: "UPDATE", entityType: type, entityId: id, before: { theme: before }, after: { theme } });
  revalidatePath(path);
  return { success: true };
}
