"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { submitKnowledgeDraftAction } from "./actions";

/** Bouton « Soumettre à validation » affiché à l'auteur sur la page de son brouillon. */
export function SubmitDraftForm({ id, updatedAt }: { id: string; updatedAt: string }) {
  const [state, formAction, pending] = useActionState(submitKnowledgeDraftAction, undefined);
  return (
    <form action={formAction} className="flex flex-col gap-2 rounded-lg border border-border bg-muted/40 p-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="updatedAt" value={updatedAt} />
      <p className="text-sm text-muted-foreground">
        Ce brouillon n’est visible que par toi et l’équipe. Une fois soumis, il part en relecture avant publication.
      </p>
      <div>
        <Button type="submit" size="sm" disabled={pending}>
          <Send /> {pending ? "Envoi…" : "Soumettre à validation"}
        </Button>
      </div>
      {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
    </form>
  );
}
