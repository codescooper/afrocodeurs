"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

import { ImageUploadButton } from "@/features/media/image-upload";
import { setKnowledgeCoverAction, type CoverFormState } from "./actions";

/** Aperçu d'une couverture : l'image entière, sans recadrage (affiches verticales comprises). */
function CoverPreview({ url }: { url: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="Aperçu de la couverture" className="max-h-64 w-auto rounded-md border border-border object-contain" />
  );
}

/** Champ de couverture du formulaire de création (valeur envoyée dans `coverImageUrl`). */
export function CoverField() {
  const [url, setUrl] = useState("");
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">Image de couverture (optionnelle)</span>
      <input type="hidden" name="coverImageUrl" value={url} />
      {url && <CoverPreview url={url} />}
      <span className="flex items-center gap-4">
        <ImageUploadButton onUploaded={(next) => setUrl(next)} label={url ? "Changer l’image" : "Téléverser une image"} />
        {url && (
          <button type="button" onClick={() => setUrl("")} className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline hover:text-foreground">
            <X className="size-3.5" /> Retirer
          </button>
        )}
      </span>
      <span className="text-xs text-muted-foreground">JPEG, PNG, WebP ou GIF, 5 Mo maximum. Format paysage conseillé pour les aperçus de partage.</span>
    </div>
  );
}

/** Gestion de la couverture d'une ressource existante (auteur ou modérateur). */
export function CoverEditor({ id, updatedAt, current }: { id: string; updatedAt: string; current: string | null }) {
  const router = useRouter();
  const [draft, setDraft] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(async (prev: CoverFormState, formData: FormData) => {
    const result = await setKnowledgeCoverAction(prev, formData);
    if (result?.success) {
      setDraft(null);
      router.refresh();
    }
    return result;
  }, undefined);

  const shown = draft ?? current;
  return (
    <form action={formAction} className="flex flex-col gap-2 rounded-lg border border-dashed border-border p-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="updatedAt" value={updatedAt} />
      <input type="hidden" name="coverImageUrl" value={draft ?? ""} />
      <span className="text-sm font-medium">Image de couverture</span>
      {draft && <CoverPreview url={draft} />}
      <span className="flex flex-wrap items-center gap-4">
        <ImageUploadButton onUploaded={(next) => setDraft(next)} label={shown ? "Choisir une autre image" : "Ajouter une image"} />
        {draft && (
          <button type="submit" disabled={pending} className="text-xs font-semibold text-primary underline disabled:opacity-50">
            {pending ? "Enregistrement…" : "Enregistrer la couverture"}
          </button>
        )}
        {!draft && current && (
          <button type="submit" disabled={pending} className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline hover:text-foreground disabled:opacity-50">
            <X className="size-3.5" /> Retirer la couverture
          </button>
        )}
        {draft && (
          <button type="button" onClick={() => setDraft(null)} className="text-xs text-muted-foreground underline">
            Annuler
          </button>
        )}
      </span>
      {state?.error && <p className="text-xs text-destructive">{state.error}</p>}
    </form>
  );
}
