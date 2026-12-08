"use server";

import { revalidatePath } from "next/cache";

import { guard } from "@/lib/guard";
import { addWatchSource, reviewWatchItem, setWatchSourceActive } from "./service";

export type WatchFormState = { error?: string; success?: string } | undefined;

/** Ajouter une source : réservé aux administrateurs (la liste fermée fait la fiabilité). */
export async function addWatchSourceAction(_previous: WatchFormState, formData: FormData): Promise<WatchFormState> {
  const access = await guard({ permission: "content:manage" });
  if (!access.ok) return { error: access.error };
  const result = await addWatchSource(access.user.id, { name: formData.get("name"), feedUrl: formData.get("feedUrl") });
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/veille");
  return { success: "Source ajoutée. Ses articles arriveront à la prochaine collecte." };
}

export async function toggleWatchSourceAction(formData: FormData): Promise<void> {
  const access = await guard({ permission: "content:manage" });
  if (!access.ok) return;
  const id = formData.get("id");
  const active = formData.get("active");
  if (typeof id !== "string" || (active !== "true" && active !== "false")) return;
  await setWatchSourceActive(access.user.id, id, active === "true");
  revalidatePath("/admin/veille");
}

/** Approuver (avec une phrase d'impact) ou écarter un article de la file. */
export async function reviewWatchItemAction(_previous: WatchFormState, formData: FormData): Promise<WatchFormState> {
  const access = await guard({ permission: "content:validate" });
  if (!access.ok) return { error: access.error };
  const id = formData.get("id");
  const decision = formData.get("decision");
  if (typeof id !== "string" || (decision !== "approve" && decision !== "reject")) return { error: "Demande invalide." };
  const result = await reviewWatchItem(access.user.id, id, decision, formData.get("impact"));
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/veille");
  return { success: decision === "approve" ? "Ajoutée au prochain digest." : "Article écarté." };
}
