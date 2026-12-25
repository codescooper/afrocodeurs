"use client";

import { ActionForm } from "@/components/shared/action-form";
import { Button } from "@/components/ui/button";
import { moderateRootChallengeAction } from "./actions";

/** Renvoi d'un défi à son auteur, avec l'explication qu'il recevra. */
export function RootReviewForm({ id, decision, label }: { id: string; decision: "reject" | "unpublish"; label: string }) {
  return (
    <ActionForm action={moderateRootChallengeAction} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="decision" value={decision} />
      <input name="note" required maxLength={500} aria-label="Ce que l’auteur doit corriger" placeholder="Ce que l’auteur doit corriger" className="h-9 min-w-48 flex-1 rounded-md border border-border bg-background px-3 text-sm" />
      <Button type="submit" size="sm" variant="destructive">{label}</Button>
    </ActionForm>
  );
}
