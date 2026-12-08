"use client";

import { useActionState } from "react";

import { ActionForm } from "@/components/shared/action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addWatchSourceAction, editApprovedWatchItemAction, reviewWatchItemAction, syncWatchSourcesAction } from "./actions";

function Status({ state }: { state: { error?: string; success?: string } | undefined }) {
  return (
    <p className="text-sm" aria-live="polite">
      {state?.error && <span className="text-destructive">{state.error}</span>}
      {state?.success && <span className="text-emerald-600">{state.success}</span>}
    </p>
  );
}

export function WatchSourceForm() {
  const [state, action, pending] = useActionState(addWatchSourceAction, undefined);
  return (
    <ActionForm action={action} resetAfterSuccess={state?.success ? state : undefined} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Nom du média
          <Input name="name" required minLength={2} maxLength={80} placeholder="TechCabal" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Adresse du flux RSS ou Atom
          <Input name="feedUrl" type="url" required maxLength={2048} placeholder="https://exemple.com/feed" />
        </label>
        <Button type="submit" disabled={pending}>
          {pending ? "Ajout…" : "Ajouter la source"}
        </Button>
      </div>
      <Status state={state} />
    </ActionForm>
  );
}

export function WatchReviewForm({ id, title }: { id: string; title: string }) {
  const [state, action, pending] = useActionState(reviewWatchItemAction, undefined);
  if (state?.success) return <Status state={state} />;
  return (
    <ActionForm action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Pourquoi ça compte pour nous (facultatif, sinon l’extrait du média est repris)
        <Textarea
          name="impact"
          maxLength={280}
          rows={2}
          aria-label={`Pourquoi « ${title} » compte pour la communauté`}
          placeholder="Ex. : les développeurs du Kenya et du Nigeria peuvent désormais payer l'API en monnaie locale."
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" name="decision" value="approve" size="sm" disabled={pending}>
          Approuver pour le digest
        </Button>
        <Button type="submit" name="decision" value="reject" size="sm" variant="outline" disabled={pending}>
          Écarter
        </Button>
        <Status state={state} />
      </div>
    </ActionForm>
  );
}

/** Corriger la phrase d'impact ou retirer une actualité approuvée, avant l'envoi. */
export function WatchApprovedForm({ id, title, impact }: { id: string; title: string; impact: string | null }) {
  const [state, action, pending] = useActionState(editApprovedWatchItemAction, undefined);
  if (state?.success === "Actualité retirée du digest.") return <Status state={state} />;
  return (
    <ActionForm action={action} className="mt-2 flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <Textarea
        name="impact"
        maxLength={280}
        rows={2}
        defaultValue={impact ?? ""}
        aria-label={`Phrase d’impact de « ${title} »`}
        placeholder="Phrase d’impact (facultative)"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" name="intent" value="save" size="sm" variant="outline" disabled={pending}>
          Enregistrer la phrase
        </Button>
        <Button type="submit" name="intent" value="withdraw" size="sm" variant="ghost" disabled={pending}>
          Retirer du digest
        </Button>
        <Status state={state} />
      </div>
    </ActionForm>
  );
}

/** Collecte immédiate, sans attendre la collecte planifiée. */
export function WatchSyncForm() {
  const [state, action, pending] = useActionState(syncWatchSourcesAction, undefined);
  return (
    <ActionForm action={action} className="flex flex-wrap items-center gap-3">
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Collecte en cours…" : "Collecter maintenant"}
      </Button>
      <Status state={state} />
    </ActionForm>
  );
}
