"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { guard } from "@/lib/guard";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { normalizePublicLink, normalizeSourceUrl } from "@/lib/member-feed";
import { itemKey, refreshSource } from "./service";

// "use server" files may only export async functions.
const MAX_SOURCES = 10;
const MAX_MANUAL_UPDATES = 100;

export async function sourceAction(form: FormData) {
  const g = await guard({ verified: true });
  if (!g.ok) redirect(`/dashboard/sources?error=${encodeURIComponent(g.error)}`);
  const userId = g.user.id;
  let error = "";
  try {
    if (!rateLimit(`sources:${userId}`, 20, 60_000).ok) throw new Error("Trop de demandes. Réessayez dans une minute.");
    const operation = String(form.get("operation"));
    const id = String(form.get("id") || "");
    if (operation === "add") {
      if (form.get("consent") !== "on") throw new Error("Votre consentement est nécessaire pour cette source.");
      const kind = form.get("kind") === "github" ? "github" : "feed";
      const url = normalizeSourceUrl(String(form.get("url") || ""), kind);
      const source = await db.$transaction(async tx => {
        // Per-member lock shared with removal and manual creation.
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        const existing = await tx.memberSource.findUnique({ where: { userId_url: { userId, url } } });
        if (existing) {
          // Reconnecting with another type must use the parser chosen now.
          return existing.kind === kind ? existing : tx.memberSource.update({ where: { id: existing.id }, data: { kind } });
        }
        if (await tx.memberSource.count({ where: { userId } }) >= MAX_SOURCES) throw new Error(`Limite : ${MAX_SOURCES} sources par membre.`);
        return tx.memberSource.create({ data: { userId, url, kind } });
      });
      await refreshSource(source.id, userId);
    } else if (operation === "refresh") {
      await refreshSource(id, userId);
    } else if (operation === "remove") {
      await db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        await tx.memberSource.deleteMany({ where: { id, userId } });
      });
    } else if (operation === "manual") {
      const url = normalizePublicLink(String(form.get("url") || ""));
      const title = String(form.get("title") || "").trim().slice(0, 200);
      const summary = String(form.get("summary") || "").trim().slice(0, 2000);
      if (!title || !summary) throw new Error("Titre et résumé nécessaires.");
      const externalId = itemKey(url);
      await db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        const existing = await tx.memberUpdate.findUnique({ where: { userId_externalId: { userId, externalId } } });
        if (existing) return;
        if (await tx.memberUpdate.count({ where: { userId, sourceId: null } }) >= MAX_MANUAL_UPDATES) {
          throw new Error(`Limite : ${MAX_MANUAL_UPDATES} fiches manuelles par membre. Supprimez-en avant d'en ajouter.`);
        }
        await tx.memberUpdate.create({ data: { userId, externalId, title, summary, url } });
      });
    } else if (operation === "publish") {
      // Conditional: a repeated publish keeps the first approval date.
      await db.memberUpdate.updateMany({ where: { id, userId, approvedAt: null }, data: { approvedAt: new Date() } });
    } else if (operation === "hide") {
      await db.memberUpdate.updateMany({ where: { id, userId, approvedAt: { not: null } }, data: { approvedAt: null } });
    } else throw new Error("Action inconnue.");
  } catch (e) { error = e instanceof Error ? e.message : "Action impossible."; }
  revalidatePath("/dashboard/sources"); revalidatePath("/members-feed");
  redirect(`/dashboard/sources?${error ? `error=${encodeURIComponent(error)}` : "saved=1"}`);
}
