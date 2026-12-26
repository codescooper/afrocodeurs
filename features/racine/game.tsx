"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { playRootAction, startRootGameAction, testRootChallengeAction, type Proof, type RootResponse } from "./actions";
import { HINT_COST, HOME, MAN, stars } from "./engine";
import "./racine.css";
import { makeScene } from "./scene";
import type { GameDto, View } from "./service";

type Line = { k: string; text: string };
type Scene = ReturnType<typeof makeScene>;

const tilde = (p: string) => (p === HOME ? "~" : p.startsWith(`${HOME}/`) ? `~${p.slice(HOME.length)}` : p);
const parentOf = (p: string) => p.slice(0, p.lastIndexOf("/")) || "/";
const nameOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const isWide = (root: HTMLElement | null) => (root?.clientWidth ?? 0) > 820;

/** Complétion : ne propose que ce que le joueur a déjà découvert. */
function complete(text: string, view: View): { word: string; list: string[] } {
  const match = /([^\s|;&>]*)$/.exec(text)!, word = match[1], before = text.slice(0, match.index).trimEnd();
  if ((!before || /(\||;|&&|sudo)$/.test(before)) && !word.includes("/")) {
    return { word, list: ["help", ...Object.keys(MAN)].filter((name) => name.startsWith(word)).map((name) => `${name} `) };
  }
  const cut = word.lastIndexOf("/") + 1, folder = word.slice(0, cut), tail = word.slice(cut), parts: string[] = [];
  const full = folder.startsWith("~") ? HOME + folder.slice(1) : folder.startsWith("/") ? folder : `${view.cwd}/${folder}`;
  for (const part of full.split("/")) { if (part === "..") parts.pop(); else if (part && part !== ".") parts.push(part); }
  const dir = `/${parts.join("/")}`;
  return {
    word,
    list: view.nodes.filter((n) => n.path !== "/" && parentOf(n.path) === dir && nameOf(n.path).startsWith(tail) && (tail || !nameOf(n.path).startsWith(".")))
      .map((n) => folder + nameOf(n.path) + (n.dir ? "/" : " ")),
  };
}

const intro = (view: View, resumed: boolean): Line[] => [
  { k: "info", text: view.story },
  { k: "info", text: resumed ? "Votre partie reprend là où vous l’aviez laissée." : "Tapez « help » pour la liste des commandes. L’aide et les fautes de frappe sont gratuites." },
  ...view.hints.given.map((text: string) => ({ k: "hint", text })),
];

type Source = { slug: string } | { testId: string };
type Props = { initial: GameDto; resumed?: boolean; record: number; source: Source; onExit: () => void; onProof?: (proof: Proof) => void };

export function RootGame({ initial, resumed = false, record, source, onExit, onProof }: Props) {
  const [game, setGame] = useState(initial);
  const [lines, setLines] = useState<Line[]>(() => intro(initial.view, resumed));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [plein, setPlein] = useState(true);
  const [whole, setWhole] = useState(false);
  const [proof, setProof] = useState<Proof | null>(null);
  const [showEnd, setShowEnd] = useState(false);
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), term = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null), scene = useRef<Scene | null>(null);
  /** Verrou immédiat : un état React n'est à jour qu'au rendu suivant, trop tard pour un double envoi. */
  const sending = useRef(false);
  const history = useRef<{ list: string[]; at: number; draft: string }>({ list: [], at: 0, draft: "" });
  const current = useRef(initial);
  const { view } = game;
  const over = view.status !== "play";

  const pick = useCallback(({ path, dir }: { path: string; dir: boolean }) => {
    const { cwd, status } = current.current.view;
    if (status !== "play") return;
    const base = cwd === "/" ? "/" : `${cwd}/`, short = path.startsWith(base) ? path.slice(base.length) : tilde(path);
    const word = /[^\w./~-]/.test(short) ? `'${short}'` : short;
    setText((old) => (old.trim() ? `${old.trimEnd()} ${word}` : `${dir ? "cd" : "cat"} ${word}`));
    field.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const made = makeScene(canvas.current!, { onPick: pick });
    scene.current = made;
    const fit = () => {
      const width = root.current?.clientWidth ?? 0;
      made.inset(isWide(root.current) ? { l: width > 1080 ? 270 : 0, r: (term.current?.offsetWidth ?? 0) + 24, t: width > 1080 ? 20 : 200, b: 24 } : { l: 0, r: 0, t: 104, b: 44 });
    };
    const watcher = new ResizeObserver(fit);
    watcher.observe(root.current!);
    fit();
    made.set(current.current.view, current.current.view.decor);
    if (isWide(root.current)) field.current?.focus({ preventScroll: true });
    return () => { watcher.disconnect(); made.stop(); scene.current = null; };
  }, [pick]);

  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight); }, [lines]);
  useEffect(() => {
    if (!over) return;
    // Laisser voir l'arbre refleurir, ou s'éteindre, avant d'afficher le bilan.
    const timer = setTimeout(() => setShowEnd(true), view.status === "won" ? 1500 : 900);
    return () => clearTimeout(timer);
  }, [over, view.status]);
  useEffect(() => { if (!busy && !over && isWide(root.current)) field.current?.focus({ preventScroll: true }); }, [busy, over]);

  const show = (more: Line[]) => setLines((old) => [...old, ...more].slice(-500));

  async function send(request: () => Promise<RootResponse>, done: (response: RootResponse) => void) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    try { done(await request()); }
    catch { show([{ k: "err", text: "Connexion perdue. Réessayez : aucune commande ne sera comptée deux fois." }]); }
    finally { sending.current = false; setBusy(false); }
  }

  function receive(response: RootResponse) {
    const events = response.events ?? [];
    if (response.game) {
      const after = scene.current?.play(events);
      current.current = response.game;
      setGame(response.game);
      scene.current?.set(response.game.view);
      after?.();
    }
    if (events.some((event) => event.t === "clear")) setLines([]);
    show([...(response.out ?? []), ...(response.error ? [{ k: "err", text: response.error }] : [])]);
    if (response.proof) { setProof(response.proof); onProof?.(response.proof); }
  }

  const move = (action: { type: "line"; line: string } | { type: "hint" }) => send(() => playRootAction({ id: game.id, version: game.version, move: action }), receive);

  function submit() {
    const line = text.trim();
    if (!line || over || sending.current) return;
    show([{ k: "moi", text: `${tilde(view.cwd)}$ ${line}` }]);
    history.current.list.push(line);
    history.current.at = history.current.list.length;
    setText("");
    void move({ type: "line", line });
  }

  const restart = () => send(() => ("slug" in source ? startRootGameAction({ slug: source.slug, fresh: true }) : testRootChallengeAction({ id: source.testId })), (response) => {
    if (!response.game) return show([{ k: "err", text: response.error ?? "La partie n’a pas pu redémarrer." }]);
    current.current = response.game;
    setShowEnd(false); setProof(null); setGame(response.game); setLines(intro(response.game.view, false)); setText(""); setWhole(false);
    scene.current?.reset(); scene.current?.whole(false); scene.current?.set(response.game.view, response.game.view.decor);
  });

  function onKey(event: KeyboardEvent<HTMLInputElement>) {
    const h = history.current;
    // Champ vide : Tab garde son rôle normal, pour pouvoir sortir du terminal au clavier.
    if (event.key === "Tab" && !event.shiftKey && text) {
      event.preventDefault();
      const { word, list } = complete(text, view);
      if (!list.length) return;
      let common = list[0];
      for (const item of list) while (!item.startsWith(common)) common = common.slice(0, -1);
      if (common.length > word.length) setText(text.slice(0, text.length - word.length) + common);
      else if (list.length > 1) show([{ k: "info", text: list.map((item) => item.trim()).join("   ") }]);
    } else if (event.key === "Escape") setText("");
    else if (event.key === "ArrowUp" && h.at > 0) { event.preventDefault(); if (h.at === h.list.length) h.draft = text; h.at -= 1; setText(h.list[h.at]); }
    else if (event.key === "ArrowDown" && h.at < h.list.length) { event.preventDefault(); h.at += 1; setText(h.list[h.at] ?? h.draft); }
  }

  const put = (value: string) => { setText(value); field.current?.focus({ preventScroll: true }); };
  const { word, list } = complete(text, view);
  const chips: [string, string][] = !text
    ? ["ls", "ls -a", "cat ", "cd ", "cd ..", "grep ", "ps aux", "sudo "].map((value) => [value.trim(), value])
    : [...list.slice(0, 7).map((value): [string, string] => [value.trim(), text.slice(0, text.length - word.length) + value]), ...["|", ">", "-"].map((sign): [string, string] => [sign, `${text.trimEnd()} ${sign}${sign === "-" ? "" : " "}`])];
  const level = view.seve / view.max;

  return <div ref={root} className={cn("racine", plein && "plein")}>
    <div className="jeu">
      <canvas ref={canvas} className="monde" role="img" aria-label="Le baobab, vu en coupe. Ce qu’il montre est aussi écrit dans le terminal." />
      <div className="hud">
        <div className="tableau">
          <div className="haut"><span>Sève</span><span>{view.seve} / {view.max}</span></div>
          <div className={cn("jauge", level < 0.3 && "bas")}><i style={{ width: `${level * 100}%` }} /></div>
          <div className={cn("ronge", view.eat > 0 && "mal")}>−{1 + view.eat} par commande{view.eat > 0 && " : l’arbre est rongé"}</div>
          <ul className="buts" aria-live="polite">{view.goals.map((goal: { label: string; done: boolean }, i: number) => <li key={i} className={goal.done ? "fait" : undefined}><span className="case" aria-hidden>{goal.done && "✓"}</span><span>{goal.label}{goal.done && <span className="sr-only"> (atteint)</span>}</span></li>)}</ul>
        </div>
        <div className="rang">
          <button type="button" onClick={() => { scene.current?.whole(!whole); setWhole(!whole); }}>{whole ? "Suivre Ananse" : "Voir l’arbre"}</button>
          {view.hints.left > 0 && <button type="button" disabled={over || busy} onClick={() => move({ type: "hint" })}>Indice (−{HINT_COST})</button>}
          <button type="button" disabled={busy} onClick={restart}>Recommencer</button>
          <button type="button" className="bascule" onClick={() => setPlein(!plein)}>{plein ? "Réduire" : "Plein écran"}</button>
          <button type="button" onClick={onExit}>Quitter</button>
        </div>
      </div>
      <section ref={term} className="term" aria-label="Terminal">
        <div ref={log} className="log" role="log" tabIndex={0} aria-label="Sortie du terminal">{lines.map((line, i) => <div key={i} className={line.k}>{line.text}</div>)}</div>
        <div className="puces">{chips.map(([label, value]) => <button key={label} type="button" disabled={over} onClick={() => put(value)}>{label}</button>)}</div>
        <form className="saisie" onSubmit={(event) => { event.preventDefault(); submit(); }}>
          <label htmlFor="racine-commande">ananse@baobab:{tilde(view.cwd)}$</label>
          <input id="racine-commande" ref={field} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={onKey} disabled={over} maxLength={400} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" />
          <button disabled={over || busy} aria-label="Exécuter">↵</button>
        </form>
      </section>
    </div>
    {showEnd && over && <End view={view} record={record} proof={proof} test={"testId" in source} busy={busy} onReplay={restart} onExit={onExit} />}
  </div>;
}

function End({ view, record, proof, test, busy, onReplay, onExit }: { view: View; record: number; proof: Proof | null; test: boolean; busy: boolean; onReplay: () => void; onExit: () => void }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus(); }, []);
  const won = view.status === "won", rating = stars(view.used, record);
  let title = "La sève est épuisée", body: ReactNode = <p>Chaque commande coûte de la sève, et chaque termite en prend davantage. Les secrets changeront à la prochaine partie.</p>;
  if (won && test) {
    title = proof?.ok ? "Défi validé" : "Gagné, mais par chance";
    body = proof?.ok ? <p>Votre solution fonctionne aussi sur {proof.tries} autres tirages. Votre record, {view.used} commandes, devient la référence.</p>
      : <p>Votre solution n’a réussi que {proof?.wins ?? 0} fois sur {proof?.tries ?? 20} avec d’autres secrets. Un joueur pourrait se retrouver bloqué. Gagnez sans deviner : lisez la valeur dans le jeu avant de l’utiliser.</p>;
  } else if (won) {
    title = "L’arbre refleurit";
    body = <><p className="etoiles" role="img" aria-label={`${rating} étoiles sur 3`}>{"★".repeat(rating)}<span>{"★".repeat(3 - rating)}</span></p><p>{view.used} commandes. Référence : {record}. {rating < 3 ? "Un tuyau bien placé peut remplacer plusieurs commandes." : "Aussi bien que la référence, ou mieux."}</p></>;
  }
  const leave = won && (test || rating === 3);
  const replay = <button key="replay" ref={leave ? undefined : first} type="button" className={leave ? undefined : "or"} disabled={busy} onClick={onReplay}>{won ? "Rejouer" : "Recommencer"}</button>;
  const exit = <button key="exit" ref={leave ? first : undefined} type="button" className={leave ? "or" : undefined} onClick={onExit}>{test ? "Retour à l’atelier" : "Quitter"}</button>;
  return <div className="voile"><div className="fin" role="dialog" aria-modal="true" aria-labelledby="racine-fin"><h2 id="racine-fin">{title}</h2>{body}<div className="rang">{leave ? [exit, replay] : [replay, exit]}</div></div></div>;
}
