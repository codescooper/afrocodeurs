"use server";

import { revalidatePath } from "next/cache";

import { guard } from "@/lib/guard";
import {
  addWatchSource,
  manualSyncWatchSources,
  reviewWatchItem,
  setWatchSourceActive,
  updateWatchImpact,
  withdrawWatchItem,
} from "./service";

export type WatchFormState = { error?: string; success?: string } | undefined;

function refresh() {
  revalidatePath("/admin/veille");
  revalidatePath("/veille");
}

/** Ajouter une source : réservé aux administrateurs (la liste fermée fait la fiabilité). */
export async function addWatchSourceAction(_previous: WatchFormState, formData: FormData): Promise<WatchFormState> {
  const access = await guard({ permission: "content:manage" });
  if (!access.ok) return { error: access.error };
  const result = await addWatchSource(access.user.id, { name: formData.get("name"), feedUrl: formData.get("feedUrl") });
  if (!result.ok) return { error: result.error };
  refresh();
  return { success: "Source ajoutée. Ses articles arriveront à la prochaine collecte." };
}

export async function toggleWatchSourceAction(formData: FormData): Promise<void> {
  const access = await guard({ permission: "content:manage" });
  if (!access.ok) return;
  const id = formData.get("id");
  const active = formData.get("active");
  if (typeof id !== "string" || (active !== "true" && active !== "false")) return;
  await setWatchSourceActive(access.user.id, id, active === "true");
  refresh();
}

/** Approuver (avec, si possible, une phrase d'impact) ou écarter un article de la file. */
export async function reviewWatchItemAction(_previous: WatchFormState, formData: FormData): Promise<WatchFormState> {
  const access = await guard({ permission: "content:validate" });
  if (!access.ok) return { error: access.error };
  const id = formData.get("id");
  const decision = formData.get("decision");
  if (typeof id !== "string" || (decision !== "approve" && decision !== "reject")) return { error: "Demande invalide." };
  const result = await reviewWatchItem(access.user.id, id, decision, formData.get("impact"));
  if (!result.ok) return { error: result.error };
  refresh();
  return { success: decision === "approve" ? "Ajoutée au prochain digest." : "Article écarté." };
}

/** Corriger la phrase d'impact, ou retirer, une actualité approuvée pas encore envoyée. */
export async function editApprovedWatchItemAction(_previous: WatchFormState, formData: FormData): Promise<WatchFormState> {
  const access = await guard({ permission: "content:validate" });
  if (!access.ok) return { error: access.error };
  const id = formData.get("id");
  const intent = formData.get("intent");
  if (typeof id !== "string" || (intent !== "save" && intent !== "withdraw")) return { error: "Demande invalide." };
  const result =
    intent === "save"
      ? await updateWatchImpact(access.user.id, id, formData.get("impact"))
      : await withdrawWatchItem(access.user.id, id);
  if (!result.ok) return { error: result.error };
  refresh();
  return { success: intent === "save" ? "Phrase enregistrée." : "Actualité retirée du digest." };
}

/** Lancer la collecte sans attendre celle de 5 h 30 (administrateurs). */
export async function syncWatchSourcesAction(): Promise<WatchFormState> {
  const access = await guard({ permission: "content:manage" });
  if (!access.ok) return { error: access.error };
  const result = await manualSyncWatchSources();
  if (!result.ok) return { error: result.error };
  refresh();
  const failed = result.failed ? `, ${result.failed} en échec` : "";
  return { success: `${result.checked} source(s) lue(s), ${result.added} nouvel(s) article(s)${failed}.` };
}
