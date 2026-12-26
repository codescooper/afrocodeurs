"use client";

import { ActionForm } from "@/components/shared/action-form";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { ThemeSelect } from "@/features/themes/theme-select";
import { updateChallengeAction } from "./actions";
import { CHALLENGE_DIFFICULTY_LABELS } from "./constants";

const field = "rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary";

type EditableChallenge = {
  id: string; title: string; story: string | null; instructions: string; difficulty: string; theme: string | null;
  solutionExplanation: string; hints: { position: number; content: string }[];
  /** Correction par la modération : le statut ne change pas. */
  keepStatus: boolean;
  /** Énigme en cours : difficulté figée. */
  locked: boolean;
};

export function ChallengeForm({ challenge }: { challenge: EditableChallenge }) {
  const [state, action, pending] = useActionState(updateChallengeAction, undefined);
  return <ActionForm action={action} className="flex flex-col gap-5">
    <input type="hidden" name="id" value={challenge.id} />
    {challenge.locked && <input type="hidden" name="difficulty" value={challenge.difficulty} />}
    <label className="flex flex-col gap-1 text-sm font-medium">Titre<input name="title" defaultValue={challenge.title} required minLength={5} maxLength={140} className={field} /></label>
    <label className="flex flex-col gap-1 text-sm font-medium">Mise en situation (optionnelle)<textarea name="story" defaultValue={challenge.story ?? ""} rows={3} maxLength={1000} className={field} placeholder="Plantez le décor sans révéler la réponse." /></label>
    <label className="flex flex-col gap-1 text-sm font-medium">Consigne<textarea name="instructions" defaultValue={challenge.instructions} required minLength={20} rows={7} className={field} /></label>
    <ThemeSelect className={field} defaultValue={challenge.theme} />
    <label className="flex flex-col gap-1 text-sm font-medium">Difficulté<select name="difficulty" disabled={challenge.locked} defaultValue={challenge.difficulty} className={field}>{Object.entries(CHALLENGE_DIFFICULTY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label className="flex flex-col gap-1 text-sm font-medium">Réponse attendue<input name="answer" maxLength={200} className={field} autoComplete="off" /><span className="text-xs font-normal text-muted-foreground">Elle sera hashée et ne sera jamais envoyée au navigateur. Laissez vide pour garder la réponse actuelle.</span></label>
    <label className="flex flex-col gap-1 text-sm font-medium">Explication complète de la solution<textarea name="solutionExplanation" defaultValue={challenge.solutionExplanation} required minLength={20} rows={5} className={field} /></label>
    <fieldset className="flex flex-col gap-3 rounded-lg border border-border p-4"><legend className="px-1 font-semibold">Indices progressifs</legend>{[1,2,3].map((n) => <label key={n} className="flex flex-col gap-1 text-sm font-medium">Indice {n} (optionnel)<textarea name={`hint${n}`} defaultValue={challenge.hints.find((hint) => hint.position === n)?.content} rows={2} maxLength={500} className={field} /></label>)}</fieldset>
    {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
    {challenge.keepStatus ? <Button className="self-start" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer la correction"}</Button> : <div className="flex gap-3"><Button name="intent" value="draft" variant="outline" disabled={pending}>Enregistrer le brouillon</Button><Button name="intent" value="submit" disabled={pending}>Soumettre à la modération</Button></div>}
  </ActionForm>;
}
