"use client";

import { useEffect, useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { playMoveAction, startGameAction, type GameResponse } from "./actions";
import styles from "./network-game.module.css";
import { DAYS, MODES, MODE_KEYS, RANKED_GAMES_PER_WEEK, SIZE, TERRAINS, neighbours, rankLabel, stormBand, type GameView, type Mode, type Move, type MoveEvent, type Terrain } from "./rules";
import type { GameDto } from "./service";

type Tool = "cable" | "drone" | "shield";
type Message = { text: string; error?: boolean };

const number = (n: number) => n.toLocaleString("fr-FR");
const credits = (n: number) => `${n} crédit${n > 1 ? "s" : ""}`;

function describe(event: MoveEvent): string {
  if (event.type === "cable") {
    if (event.village) return `${event.village.name} est relié : ${number(event.village.people)} habitants.`;
    return event.surprise ? `Terrain découvert : ce câble a coûté ${credits(event.cost)}.` : `Câble posé pour ${credits(event.cost)}.`;
  }
  if (event.type === "drone") return `Le drone a révélé ${event.count} case${event.count > 1 ? "s" : ""}.`;
  if (event.type === "shield") return "Câble blindé : l’orage ne peut plus le couper.";
  const cut = event.cut.length;
  return `Nuit ${event.day} : ${cut === 0 ? "aucun câble coupé" : cut === 1 ? "1 câble coupé" : `${cut} câbles coupés`}. ${number(event.people)} habitants reliés, +${credits(event.income)}.`;
}

export function NetworkGame({ seasonMode, used, best, active, training }: { seasonMode: Mode; used: number; best: number | null; active: GameDto | null; training: GameDto | null }) {
  const [game, setGame] = useState<GameDto | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [struck, setStruck] = useState<number[]>([]);
  const [mode, setMode] = useState<Mode>(seasonMode);
  const [pending, startTransition] = useTransition();
  const top = useRef<HTMLDivElement>(null);
  /** Verrou immédiat : `pending` n'est à jour qu'au rendu suivant, trop tard pour un double clic. */
  const sending = useRef(false);
  const [opened, setOpened] = useState(0);

  // À l'ouverture d'une carte, amener le plateau à l'écran.
  useEffect(() => { if (opened > 0) top.current?.scrollIntoView({ block: "start" }); }, [opened]);

  function open(next: GameDto) {
    setGame(next);
    setOpened((n) => n + 1);
    setStruck([]);
    setMessage({ text: next.view.day === 1 && next.view.score === 0 ? "Choisissez un premier village. Les cases en pointillés peuvent recevoir un câble." : "Votre partie reprend là où vous l’aviez laissée." });
  }

  function send(request: () => Promise<GameResponse>, onDone: (response: GameResponse) => void) {
    if (sending.current) return;
    sending.current = true;
    startTransition(async () => {
      try {
        onDone(await request());
      } catch {
        setMessage({ text: "Connexion perdue. Réessayez : aucun coup ne sera compté deux fois.", error: true });
      } finally {
        sending.current = false;
      }
    });
  }

  const start = (input: { kind: "ranked" } | { kind: "training"; mode: Mode }) =>
    send(() => startGameAction(input), (response) => {
      if (response.game) open(response.game);
      else setMessage({ text: response.error ?? "La partie n’a pas pu démarrer.", error: true });
    });

  const play = (move: Move) => {
    if (!game) return;
    send(() => playMoveAction({ id: game.id, version: game.version, move }), ({ game: next, event, error }) => {
      if (next) setGame(next);
      setStruck(event?.type === "night" ? event.strikes : []);
      if (error) setMessage({ text: error, error: true });
      else if (event) setMessage({ text: describe(event) });
    });
  };

  const left = RANKED_GAMES_PER_WEEK - used;
  const status = message && <p role="status" className={cn("flex min-h-14 items-center border-l-4 pl-3 leading-snug", message.error ? "border-destructive" : "border-primary")}>{message.text}</p>;

  if (!game) {
    return <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <h2 className="text-xl font-semibold">Partie classée</h2>
      <p className="mt-1 text-muted-foreground">{MODES[seasonMode].name} cette semaine. {MODES[seasonMode].rule} Votre meilleure partie compte{best !== null && ` : ${best} % pour l’instant`}.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {active ? <Button onClick={() => open(active)}>Reprendre ma partie classée</Button>
          : left > 0 ? <Button disabled={pending} onClick={() => start({ kind: "ranked" })}>{pending ? "Préparation…" : "Jouer une partie classée"}</Button>
          : <p className="font-medium">Vos {RANKED_GAMES_PER_WEEK} parties classées sont jouées. Rendez-vous lundi !</p>}
        {left > 0 && <span className="text-sm text-muted-foreground">{left} partie{left > 1 ? "s" : ""} restante{left > 1 ? "s" : ""}</span>}
      </div>
      <h2 className="mt-8 text-xl font-semibold">Entraînement</h2>
      <p className="mt-1 text-muted-foreground">Parties illimitées, hors classement.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {training && <Button variant="outline" onClick={() => open(training)}>Reprendre l’entraînement</Button>}
        <label className="flex items-center gap-2 text-sm">Saison
          <select value={mode} onChange={(event) => setMode(event.target.value as Mode)} className="min-h-10 rounded-md border border-border bg-background px-3">
            {MODE_KEYS.map((key) => <option key={key} value={key}>{MODES[key].name}</option>)}
          </select>
        </label>
        <Button variant="outline" disabled={pending} onClick={() => start({ kind: "training", mode })}>Nouvelle carte</Button>
      </div>
      {status && <div className="mt-5">{status}</div>}
    </section>;
  }

  const { view } = game;
  return <div ref={top} className="scroll-mt-9 sm:scroll-mt-20 lg:scroll-mt-4">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <p><strong>{game.ranked ? "Partie classée" : "Entraînement"}</strong> · {MODES[view.mode].name}. <span className="hidden text-muted-foreground sm:inline">{MODES[view.mode].rule}</span></p>
      {!view.over && <span className="hidden text-sm text-muted-foreground sm:inline">Partie enregistrée à chaque coup</span>}
    </div>
    <div className={styles.layout}>
      <Table view={view} struck={struck} busy={pending} onMove={play} status={view.over ? null : status} />
      <div className="flex flex-col gap-5">
        {view.over && <Result view={view} ranked={game.ranked} left={left} pending={pending}
          onReplay={() => start(game.ranked && left > 0 ? { kind: "ranked" } : { kind: "training", mode: view.mode })} />}
        {view.storm && <section className="border-t border-border pt-4"><h2 className="font-semibold">Météo de cette nuit</h2><p>Orage sur la {view.storm.axis === "row" ? "ligne" : "colonne"} {view.storm.index + 1} : {view.storm.strikes} cases sur {SIZE} seront frappées.</p></section>}
        <section className="border-t border-border pt-4"><h2 className="font-semibold">Villages</h2><ul className="mt-1 list-disc pl-5">
          {[...view.villages].sort((a, b) => b.people - a.people).map((v) => <li key={v.cell}>{v.name} : {number(v.people)} hab., +{v.income} par jour{v.linked && <strong> (relié)</strong>}</li>)}
        </ul></section>
        <section className="border-t border-border pt-4"><h2 className="font-semibold">Prix des terrains</h2><ul className="mt-2 grid grid-cols-2 gap-2 text-sm">
          {(Object.keys(TERRAINS) as Terrain[]).map((key) => <li key={key}><i aria-hidden className={cn(styles.swatch, styles[key])} />{TERRAINS[key].name} : {TERRAINS[key].min} à {TERRAINS[key].max}</li>)}
        </ul></section>
      </div>
    </div>
  </div>;
}

function Table({ view, struck, busy, onMove, status }: { view: GameView; struck: number[]; busy: boolean; onMove: (move: Move) => void; status: ReactNode }) {
  const [tool, setTool] = useState<Tool>("cable");
  const board = useRef<HTMLDivElement>(null);
  const rules = MODES[view.mode];
  const band = new Set(view.storm ? stormBand(view.storm) : []);
  const towns = new Map(view.villages.map((v) => [v.cell, v]));
  const people = view.villages.reduce((sum, v) => sum + v.people, 0);
  const linked = view.villages.reduce((sum, v) => sum + (v.linked ? v.people : 0), 0);

  function isOpen(cell: number) {
    const c = view.cells[cell];
    if (view.over || tool === "drone") return false;
    if (tool === "cable") return !c.cable && neighbours(cell).some((n) => view.cells[n].linked);
    return c.cable && !c.shielded && !towns.has(cell) && cell !== view.station;
  }

  function label(cell: number) {
    const c = view.cells[cell], town = towns.get(cell);
    const what = town ? `village ${town.name}, ${town.people} habitants${town.linked ? ", relié" : ""}` : cell === view.station ? "station de départ" : TERRAINS[c.terrain].name;
    const detail = town || cell === view.station ? "" : c.cable ? `, câble${c.shielded ? " blindé" : ""}${c.linked ? "" : " isolé"}` : c.cost !== null ? `, prix ${c.cost}` : `, prix entre ${c.min} et ${c.max}`;
    return `Ligne ${Math.floor(cell / SIZE) + 1}, colonne ${(cell % SIZE) + 1}, ${what}${detail}${band.has(cell) ? ", sous l’orage" : ""}`;
  }

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const from = Number((event.target as HTMLElement).dataset.cell);
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -SIZE, ArrowDown: SIZE }[event.key];
    if (step === undefined || !Number.isInteger(from) || !neighbours(from).includes(from + step)) return;
    event.preventDefault();
    board.current?.querySelector<HTMLButtonElement>(`[data-cell="${from + step}"]`)?.focus();
  }

  const stats = [["Jour", `${view.day}/${DAYS}`], ["Crédits", String(view.credits)], ["Reliés", `${Math.round((100 * linked) / people)} %`], ["Score", number(view.score)]];
  const tools: [Tool, string, string][] = [["cable", "Câble", "prix de la case"], ["drone", "Drone", credits(rules.drone)], ["shield", "Blindage", credits(rules.shield)]];

  return <div className="flex min-w-0 flex-col gap-3">
    <dl className="grid grid-cols-4 divide-x divide-border rounded-xl border border-border bg-card">
      {stats.map(([name, value]) => <div key={name} className="px-3 py-2"><dt className="text-xs text-muted-foreground">{name}</dt><dd className="text-lg font-bold tabular-nums">{value}</dd></div>)}
    </dl>
    {status}
    <div ref={board} role="group" aria-label="Carte du réseau. Déplacez-vous avec les flèches." aria-busy={busy} className={styles.board} onKeyDown={moveFocus}>
      {view.cells.map((c, cell) => <button key={cell} type="button" data-cell={cell} aria-label={label(cell)}
        className={cn(styles.cell, styles[c.terrain], band.has(cell) && styles.storm, isOpen(cell) && styles.open, struck.includes(cell) && styles.struck)}
        onClick={() => { if (!view.over && !busy) onMove({ type: tool, cell }); }}>
        {!c.cable && !towns.has(cell) && <span className={styles.price}>{c.cost ?? `${c.min}-${c.max}`}</span>}
      </button>)}
      <Wires view={view} />
      {view.villages.map((v) => <div key={v.cell} aria-hidden className={styles.village} style={{ left: `${(v.cell % SIZE) * 12.5}%`, top: `${Math.floor(v.cell / SIZE) * 12.5}%` }}><span className={v.linked ? styles.linked : undefined}>{v.people}</span></div>)}
    </div>
    {!view.over && <>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Outils">
        {tools.map(([key, name, price]) => <button key={key} type="button" aria-pressed={tool === key} onClick={() => setTool(key)}
          className={cn("min-h-14 rounded-lg border-2 px-1 py-1.5 leading-tight", tool === key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}>{name}<small className="block text-xs">{price}</small></button>)}
      </div>
      <button type="button" disabled={busy} onClick={() => onMove({ type: "night" })} className="min-h-13 rounded-lg bg-[#1d2440] font-bold text-white disabled:opacity-60">{view.day === DAYS ? "Passer la dernière nuit" : "Terminer la journée"}</button>
    </>}
  </div>;
}

function Wires({ view }: { view: GameView }) {
  const at = (cell: number) => [(cell % SIZE) * 10 + 5, Math.floor(cell / SIZE) * 10 + 5];
  const towns = new Set(view.villages.map((v) => v.cell));
  const cables = view.cells.flatMap((c, cell) => (c.cable ? [cell] : []));
  return <svg aria-hidden viewBox="0 0 80 80" strokeLinecap="round" className={styles.wires}>
    {cables.flatMap((cell) => neighbours(cell).filter((n) => n > cell && view.cells[n].cable).map((n) => {
      const [x, y] = at(cell), [a, b] = at(n), d = `M${x} ${y}L${a} ${b}`;
      return <g key={`${cell}-${n}`}><path d={d} stroke="#111" strokeWidth={3.4} /><path d={d} stroke={view.cells[cell].linked ? "#ffd23d" : "#a8a398"} strokeWidth={1.9} /></g>;
    }))}
    {cables.filter((cell) => !towns.has(cell)).map((cell) => {
      const [x, y] = at(cell), c = view.cells[cell];
      if (cell === view.station) return <path key={cell} d={`M${x} ${y - 4}l3.6 7h-7.2z`} fill="#111" stroke="#ffd23d" />;
      return c.shielded ? <rect key={cell} x={x - 2.4} y={y - 2.4} width={4.8} height={4.8} rx={1} fill="#fff" stroke="#111" strokeWidth={1.1} />
        : <circle key={cell} cx={x} cy={y} r={1.9} fill={c.linked ? "#ffd23d" : "#a8a398"} stroke="#111" strokeWidth={0.8} />;
    })}
  </svg>;
}

function Result({ view, ranked, left, pending, onReplay }: { view: GameView; ranked: boolean; left: number; pending: boolean; onReplay: () => void }) {
  const griot = view.griot ?? 1, percent = Math.round((100 * view.score) / griot);
  const lost = view.nights.reduce((sum, night) => sum + night.cut.length, 0);
  const top = Math.max(1, ...view.nights.map((night) => night.people));
  return <section role="status" className="rounded-xl border-2 border-primary bg-card p-5">
    <h2 className="text-lg font-semibold">{rankLabel(percent)}</h2>
    <p className="text-5xl font-bold tabular-nums">{percent} %</p>
    <p className="mt-1">du score du Griot sur cette carte ({number(view.score)} contre {number(griot)}).</p>
    <div aria-hidden className="mt-4 flex h-20 items-end gap-1.5">{view.nights.map((night) => <div key={night.day} className="min-h-0.5 flex-1 rounded-t bg-primary" style={{ height: `${(100 * night.people) / top}%` }} />)}</div>
    <p className="mt-2 text-sm text-muted-foreground">Habitants reliés, nuit après nuit. {lost === 0 ? "Aucun câble perdu" : lost === 1 ? "1 câble perdu" : `${lost} câbles perdus`} dans les orages.</p>
    <Button className="mt-4" disabled={pending} onClick={onReplay}>{ranked && left > 0 ? "Jouer une autre partie classée" : "S’entraîner sur une nouvelle carte"}</Button>
  </section>;
}
