"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { createApiTokenAction, type CreateTokenState } from "./token-actions";

const SCOPE_LABELS: Record<string, string> = {
  read: "Lecture : chercher et lire ressources, Atlas, opportunités, événements, profils, mes notifications",
  write: "Écriture : rédiger et modifier mes ressources (brouillons, soumission)",
  moderate: "Modération : publier ou refuser les ressources soumises (et, pour les administrateurs, la vue d’ensemble du site)",
};

const input = "w-full rounded-lg border bg-background p-3 text-foreground";

export function TokenForm({ scopes }: { scopes: string[] }) {
  const [state, action, pending] = useActionState<CreateTokenState, FormData>(createApiTokenAction, undefined);
  const [copied, setCopied] = useState(false);

  return (
    <div className="space-y-4">
      {state?.token && (
        <div role="status" className="space-y-3 rounded-xl border border-green-600 p-4">
          <p className="font-semibold">Jeton « {state.name} » créé. Copie-le maintenant : il ne sera plus jamais affiché.</p>
          <code className="block break-all rounded-lg bg-muted p-3 text-sm">{state.token}</code>
          <Button
            type="button"
            size="sm"
            onClick={async () => {
              await navigator.clipboard.writeText(state.token ?? "");
              setCopied(true);
            }}
          >
            {copied ? "Copié" : "Copier le jeton"}
          </Button>
        </div>
      )}
      {state?.error && (
        <p role="alert" className="rounded-lg border border-red-500 p-3">
          {state.error}
        </p>
      )}
      <form action={action} className="space-y-3" onSubmit={() => setCopied(false)}>
        <label className="block">
          Nom du jeton
          <input className={input} name="name" required minLength={2} maxLength={60} placeholder="Claude sur mon portable" />
        </label>
        <label className="block">
          Validité
          <select className={input} name="days" defaultValue="90">
            <option value="30">30 jours</option>
            <option value="90">90 jours</option>
            <option value="365">1 an</option>
          </select>
        </label>
        <fieldset className="space-y-2">
          <legend className="font-medium">Droits du jeton</legend>
          {scopes.map((scope) => (
            <label key={scope} className="flex gap-2">
              <input
                type="checkbox"
                name="scopes"
                value={scope}
                defaultChecked={scope === "read"}
                disabled={scope === "read"}
              />
              <span>{SCOPE_LABELS[scope] ?? scope}</span>
            </label>
          ))}
          <p className="text-sm text-muted-foreground">La lecture est toujours incluse. Ne coche que ce dont ton assistant a besoin.</p>
        </fieldset>
        <Button type="submit" disabled={pending}>
          {pending ? "Création…" : "Créer le jeton"}
        </Button>
      </form>
    </div>
  );
}
