import { DAYS, MODES, SIZE, TERRAINS, neighbours, stormBand, type GameView, type Mode, type Move, type MoveEvent, type Night, type StormAxis, type Terrain } from "./rules";

/**
 * Moteur de « Dernier Kilomètre ». L'état complet contient les prix et les orages à venir :
 * il ne sort jamais du serveur, seul `viewOf` est envoyé au joueur.
 */
type Storm = { axis: StormAxis; index: number; strikes: number[] };
export type GameState = {
  mode: Mode; day: number; credits: number; score: number; over: boolean; station: number;
  terrain: Terrain[]; costs: number[]; known: boolean[];
  villages: Record<string, { name: string; people: number }>;
  storms: Storm[]; cables: Record<string, 1>; shields: Record<string, 1>; nights: Night[]; griot: number;
};
/** Renvoie un nombre dans [0, 1[. En production, un tirage cryptographique : aucune graine à retrouver. */
export type Random = () => number;

const CELLS = SIZE * SIZE;
const NAMES = ["Tiébissou", "Odienné", "Natitingou", "Kpalimé", "Banfora", "Ségou", "Podor", "Atakpamé", "Korhogo", "Djougou", "Kayes", "Dapaong", "Bobo", "Sokodé", "Man", "Parakou"];
const VILLAGES = 9;
/** Bornes du score du Griot : au-delà, la carte est injuste ou trop facile et on la retire au sort. */
const FAIR_SCORE = { min: 18_000, max: 36_000 };

const dx = (a: number, b: number) => Math.abs((a % SIZE) - (b % SIZE));
const dy = (a: number, b: number) => Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE));
const distance = (a: number, b: number) => dx(a, b) + dy(a, b);
const incomeOf = (people: number) => Math.max(1, Math.round(people / 250));
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Cases révélées par un drone. */
export const droneZone = (cell: number) => range(CELLS).filter((c) => distance(c, cell) <= 3 && dx(c, cell) <= 2 && dy(c, cell) <= 2);

function shuffled<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Relief lissé puis ramené à son rang : chaque carte a la même proportion de terrains. */
function noise(random: Random): number[] {
  const raw = range(CELLS).map(random);
  const smooth = raw.map((value, i) => {
    const around = range(CELLS).filter((c) => dx(c, i) <= 1 && dy(c, i) <= 1);
    return value * 0.45 + 0.55 * (around.reduce((sum, c) => sum + raw[c], 0) / around.length);
  });
  const out: number[] = [];
  range(CELLS).sort((a, b) => smooth[a] - smooth[b]).forEach((cell, rank) => { out[cell] = rank / (CELLS - 1); });
  return out;
}

function draw(mode: Mode, random: Random): GameState {
  const relief = noise(random), soil = noise(random);
  const terrain = relief.map((v): Terrain => (v < 0.36 ? "plaine" : v < 0.62 ? "foret" : v < 0.84 ? "marais" : "roche"));
  const costs = terrain.map((t, i) => Math.round(TERRAINS[t].min + (TERRAINS[t].max - TERRAINS[t].min) * soil[i]));
  const station = [27, 28, 35, 36][Math.floor(random() * 4)];
  const names = shuffled(NAMES, random);
  const villages: GameState["villages"] = {};
  const placed: number[] = [];
  for (const cell of shuffled(range(CELLS), random)) {
    if (placed.length === VILLAGES) break;
    const far = distance(cell, station);
    if (far < 2 || placed.some((other) => distance(cell, other) < 2)) continue;
    villages[cell] = { name: names[placed.length], people: 100 * Math.max(1, Math.round(1 + far * 0.8 + random() * 4)) };
    placed.push(cell);
  }
  for (const cell of [station, ...placed]) costs[cell] = 1;
  // Orages tirés d'avance : les choix du joueur ne changent pas la météo.
  const storms = range(DAYS).map((): Storm => ({
    axis: random() < 0.5 ? "row" : "column",
    index: Math.floor(random() * SIZE),
    strikes: shuffled(range(SIZE), random).slice(0, MODES[mode].strikes),
  }));
  return {
    mode, day: 1, credits: MODES[mode].credits, score: 0, over: false, station, terrain, costs, villages, storms,
    known: costs.map((_, i) => i === station || i in villages),
    cables: { [station]: 1 }, shields: {}, nights: [], griot: 0,
  };
}

export function createGame(mode: Mode, random: Random): GameState {
  for (let attempt = 0; attempt < 200; attempt++) {
    const game = draw(mode, random);
    let rival = game;
    while (!rival.over) rival = griotDay(rival);
    if (rival.score >= FAIR_SCORE.min && rival.score <= FAIR_SCORE.max) return { ...game, griot: rival.score };
  }
  throw new Error("Aucune carte équilibrée trouvée.");
}

function linkedCells(game: GameState, cables: Record<string, 1> = game.cables): Set<number> {
  const seen = new Set([game.station]), queue = [game.station];
  while (queue.length) {
    for (const cell of neighbours(queue.pop()!)) if (cables[cell] && !seen.has(cell)) { seen.add(cell); queue.push(cell); }
  }
  return seen;
}

function peopleOn(game: GameState, linked: Set<number>): number {
  return Object.entries(game.villages).reduce((sum, [cell, village]) => sum + (linked.has(Number(cell)) ? village.people : 0), 0);
}

export type MoveResult = { ok: true; game: GameState; event: MoveEvent } | { ok: false; error: string };
const refuse = (error: string): MoveResult => ({ ok: false, error });

/** Joue un coup sans modifier l'état reçu. */
export function play(game: GameState, move: Move): MoveResult {
  if (game.over) return refuse("La partie est terminée.");
  if (move.type === "night") return playNight(game);
  const { cell } = move, mode = MODES[game.mode];
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS) return refuse("Case inconnue.");

  if (move.type === "cable") {
    if (game.cables[cell]) return refuse("Il y a déjà un câble ici.");
    const linked = linkedCells(game);
    if (!neighbours(cell).some((c) => linked.has(c))) return refuse("Un câble part toujours du réseau relié.");
    const worst = game.known[cell] ? game.costs[cell] : TERRAINS[game.terrain[cell]].max;
    if (game.credits < worst) return refuse(`Il faut pouvoir payer le pire cas : ${worst} crédits.`);
    return {
      ok: true,
      game: { ...game, credits: game.credits - game.costs[cell], cables: { ...game.cables, [cell]: 1 }, known: game.known.with(cell, true) },
      event: { type: "cable", cost: game.costs[cell], surprise: !game.known[cell], village: game.villages[cell] ?? null },
    };
  }
  if (move.type === "drone") {
    if (game.credits < mode.drone) return refuse("Pas assez de crédits pour un drone.");
    const zone = droneZone(cell);
    const count = zone.filter((c) => !game.known[c]).length;
    if (count === 0) return refuse("Cette zone est déjà connue.");
    return { ok: true, game: { ...game, credits: game.credits - mode.drone, known: game.known.map((k, c) => k || zone.includes(c)) }, event: { type: "drone", count } };
  }
  if (!game.cables[cell] || cell === game.station || game.villages[cell]) return refuse("On blinde un câble posé, hors villages.");
  if (game.shields[cell]) return refuse("Ce câble est déjà blindé.");
  if (game.credits < mode.shield) return refuse("Pas assez de crédits pour blinder.");
  return { ok: true, game: { ...game, credits: game.credits - mode.shield, shields: { ...game.shields, [cell]: 1 } }, event: { type: "shield" } };
}

function playNight(game: GameState): MoveResult {
  const storm = game.storms[game.day - 1], band = stormBand(storm);
  const strikes = storm.strikes.map((k) => band[k]);
  const cut = strikes.filter((c) => game.cables[c] && !game.shields[c] && c !== game.station && !game.villages[c]);
  const cables = Object.fromEntries(Object.keys(game.cables).filter((c) => !cut.includes(Number(c))).map((c) => [c, 1 as const]));
  const linked = linkedCells(game, cables), people = peopleOn(game, linked);
  const income = Object.entries(game.villages).reduce((sum, [c, v]) => sum + (linked.has(Number(c)) ? incomeOf(v.people) : 0), 0);
  const event: Night = { type: "night", day: game.day, strikes, cut, people, income };
  const over = game.day === DAYS;
  return {
    ok: true, event,
    game: { ...game, cables, score: game.score + people, credits: game.credits + income, nights: [...game.nights, event], over, day: over ? game.day : game.day + 1 },
  };
}

/** Seule information envoyée au joueur : ni prix caché, ni cases qui seront foudroyées, ni score du Griot en cours de partie. */
export function viewOf(game: GameState): GameView {
  const storm = game.storms[game.day - 1], linked = linkedCells(game);
  return {
    mode: game.mode, day: game.day, credits: game.credits, score: game.score, over: game.over, station: game.station,
    storm: game.over ? null : { axis: storm.axis, index: storm.index, strikes: storm.strikes.length },
    villages: Object.entries(game.villages).map(([cell, v]) => ({ cell: Number(cell), name: v.name, people: v.people, income: incomeOf(v.people), linked: linked.has(Number(cell)) })),
    cells: game.terrain.map((terrain, i) => ({
      terrain, cost: game.known[i] ? game.costs[i] : null,
      min: game.known[i] ? game.costs[i] : TERRAINS[terrain].min, max: game.known[i] ? game.costs[i] : TERRAINS[terrain].max,
      cable: Boolean(game.cables[i]), linked: linked.has(i), shielded: Boolean(game.shields[i]),
    })),
    nights: game.nights, griot: game.over ? game.griot : null,
  };
}

export const percentOf = (game: GameState) => Math.round((100 * game.score) / game.griot);

/** Plus court chemin depuis le réseau relié, avec un prix estimé par case. */
function routes(view: GameView, price: (cell: number) => number) {
  const cost = view.cells.map((c) => (c.linked ? 0 : Infinity)), from: number[] = [], done = new Set<number>();
  for (;;) {
    let best = -1;
    cost.forEach((c, i) => { if (!done.has(i) && c < Infinity && (best < 0 || c < cost[best])) best = i; });
    if (best < 0) break;
    done.add(best);
    for (const next of neighbours(best)) {
      const total = cost[best] + (view.cells[next].cable ? 0 : price(next));
      if (total < cost[next]) { cost[next] = total; from[next] = best; }
    }
  }
  const firstStep = (target: number) => {
    let step = target;
    for (let cell = target; !view.cells[cell].linked; cell = from[cell]) if (!view.cells[cell].cable) step = cell;
    return step;
  };
  return { cost, firstStep };
}

/**
 * Une journée du Griot, l'adversaire. Il ne lit que la vue du joueur : il vise le village le plus
 * rentable, contourne l'orage annoncé et blinde ses câbles vitaux. Il n'utilise jamais de drone.
 */
export function griotDay(start: GameState): GameState {
  let game = start;
  const mode = MODES[game.mode];
  for (let guard = 0; guard < CELLS; guard++) {
    const view = viewOf(game), band = new Set(stormBand(view.storm!)), towns = new Set(view.villages.map((v) => v.cell));
    const { cost, firstStep } = routes(view, (c) => (view.cells[c].min + view.cells[c].max) / 2 + (band.has(c) && !towns.has(c) ? mode.strikes / 4 : 0));
    const target = view.villages.filter((v) => !v.linked).map((v) => ({ cell: v.cell, value: v.people / (cost[v.cell] + 0.5) })).sort((a, b) => b.value - a.value)[0];
    if (!target || cost[target.cell] > view.credits * 1.3) break;
    const result = play(game, { type: "cable", cell: firstStep(target.cell) });
    if (!result.ok) break;
    game = result.game;
  }
  for (let guard = 0; guard < SIZE; guard++) {
    const before = peopleOn(game, linkedCells(game));
    const worst = stormBand(game.storms[game.day - 1])
      .filter((c) => game.cables[c] && !game.shields[c] && !game.villages[c] && c !== game.station)
      .map((cell) => {
        const without = { ...game.cables };
        delete without[cell];
        return { cell, loss: before - peopleOn(game, linkedCells(game, without)) };
      })
      .sort((a, b) => b.loss - a.loss)[0];
    if (!worst || worst.loss < 350 * mode.shield) break;
    const result = play(game, { type: "shield", cell: worst.cell });
    if (!result.ok) break;
    game = result.game;
  }
  const night = play(game, { type: "night" });
  return night.ok ? night.game : game;
}
