"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { startRootGameAction } from "./actions";
import { RootGame } from "./game";
import type { GameDto } from "./service";

/** Bouton de lancement, puis la partie à la même place. */
export function RootLauncher({ slug, record, best }: { slug: string; record: number; best: number | null }) {
  const router = useRouter();
  const [game, setGame] = useState<{ dto: GameDto; resumed: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const sending = useRef(false);

  async function start() {
    if (sending.current) return;
    sending.current = true;
    setPending(true);
    setError(null);
    try {
      const response = await startRootGameAction({ slug, fresh: false });
      if (response.game) setGame({ dto: response.game, resumed: Boolean(response.resumed) });
      else setError(response.error ?? "La partie n’a pas pu démarrer.");
    } catch {
      setError("Connexion perdue. Réessayez.");
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  if (game) return <RootGame initial={game.dto} resumed={game.resumed} record={record} source={{ slug }} onExit={() => { setGame(null); router.refresh(); }} />;
  return <div>
    <div className="flex flex-wrap items-center gap-4">
      <Button size="lg" disabled={pending} onClick={start}>{pending ? "Préparation…" : "Jouer"}</Button>
      {best !== null && <p>Votre record : <strong>{best} commandes</strong></p>}
    </div>
    {error && <p role="alert" className="mt-3 text-destructive">{error}</p>}
  </div>;
}
