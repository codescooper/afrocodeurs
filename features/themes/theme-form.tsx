"use client";

import { useActionState } from "react";

import { ActionForm } from "@/components/shared/action-form";
import { Button } from "@/components/ui/button";
import { setThemeAction } from "./actions";
import { ThemeSelect } from "./theme-select";

/** Classement d'une fiche existante, pour son auteur ou la modération. */
export function ThemeForm({ entityType, entityId, theme }: { entityType: "PROBLEM" | "KNOWLEDGE" | "CHALLENGE"; entityId: string; theme: string | null }) {
  const [state, action, pending] = useActionState(setThemeAction, undefined);
  return (
    <ActionForm action={action} className="mt-4 flex flex-wrap items-end gap-3">
      <input type="hidden" name="entityType" value={entityType} />
      <input type="hidden" name="entityId" value={entityId} />
      <ThemeSelect defaultValue={theme} className="rounded-md border border-border bg-background px-3 py-2 text-sm" />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>{pending ? "Enregistrement…" : "Classer"}</Button>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state?.success && <p role="status" className="text-sm text-accent">Thème enregistré.</p>}
    </ActionForm>
  );
}
