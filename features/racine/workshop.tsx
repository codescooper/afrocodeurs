"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { deleteRootChallengeAction, saveRootChallengeAction, submitRootChallengeAction, testRootChallengeAction } from "./actions";
import { RootGame } from "./game";
import "./racine.css";
import type { GameDto } from "./service";
import { mountWorkshop } from "./workshop-dom";

type Initial = { id: string; level: unknown; proven: boolean; record: number | null };

export function RootWorkshop({ initial }: { initial: Initial | null }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const workshop = useRef<ReturnType<typeof mountWorkshop> | null>(null);
  /** Lu une seule fois : l'atelier garde ensuite sa propre copie du défi. */
  const start = useRef(initial);
  const challenge = useRef(initial?.id);
  const [testing, setTesting] = useState<{ game: GameDto; id: string } | null>(null);

  useEffect(() => {
    const need = () => challenge.current ?? "";
    const leave = () => { workshop.current?.release(); router.push("/challenges/racine"); router.refresh(); };
    const mounted = mountWorkshop(box.current!, {
      level: start.current?.level, proven: start.current?.proven ?? false, record: start.current?.record ?? null, saved: Boolean(start.current),
      async onSave(level) {
        const response = await saveRootChallengeAction({ id: challenge.current, level });
        if (response.id && !challenge.current) {
          challenge.current = response.id;
          // Recharger la page doit rouvrir ce brouillon, pas un atelier vide.
          window.history.replaceState(null, "", `/challenges/racine/atelier/${response.id}`);
        }
        return response;
      },
      async onTest() { const response = await testRootChallengeAction({ id: need() }); if (response.game) setTesting({ game: response.game, id: need() }); return { error: response.error }; },
      async onSubmit() { const response = await submitRootChallengeAction({ id: need() }); if (!response.error) leave(); return response; },
      async onDelete() { const response = await deleteRootChallengeAction({ id: need() }); if (!response.error) leave(); return response; },
    });
    workshop.current = mounted;
    return () => { mounted.destroy(); workshop.current = null; };
  }, [router]);

  return <>
    <div className={cn("racine", testing && "hidden")}><div ref={box} className="atelier" /></div>
    {testing && <RootGame key={testing.game.id + testing.game.version} initial={testing.game} record={1} source={{ testId: testing.id }} onProof={(proof) => workshop.current?.proof(proof)} onExit={() => setTesting(null)} />}
  </>;
}
