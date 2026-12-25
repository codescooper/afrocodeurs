/** Règles publiques de « Dernier Kilomètre » : tout ce que le navigateur a le droit de connaître. */
export const SIZE = 8;
export const DAYS = 7;
export const RANKED_GAMES_PER_WEEK = 3;
/** Pourcentage du score du Griot à atteindre pour gagner la réputation de la semaine. */
export const REWARD_PERCENT = 60;

export const TERRAINS = {
  plaine: { name: "Plaine", min: 1, max: 2 },
  foret: { name: "Forêt", min: 2, max: 5 },
  marais: { name: "Marais", min: 1, max: 9 },
  roche: { name: "Roche", min: 3, max: 9 },
} as const;
export type Terrain = keyof typeof TERRAINS;

export const MODES = {
  normal: { name: "Saison sèche", rule: "Les règles de base.", drone: 1, shield: 2, strikes: 4, credits: 14 },
  harmattan: { name: "Harmattan", rule: "La poussière gêne les drones : ils coûtent 2 crédits.", drone: 2, shield: 2, strikes: 4, credits: 15 },
  pluies: { name: "Grandes pluies", rule: "L’orage touche 6 cases sur 8, mais blinder ne coûte que 1 crédit.", drone: 1, shield: 1, strikes: 6, credits: 15 },
} as const;
export type Mode = keyof typeof MODES;
export const MODE_KEYS = Object.keys(MODES) as Mode[];

export type Move = { type: "cable" | "drone" | "shield"; cell: number } | { type: "night" };
export type Night = { type: "night"; day: number; strikes: number[]; cut: number[]; people: number; income: number };
export type MoveEvent =
  | { type: "cable"; cost: number; surprise: boolean; village: { name: string; people: number } | null }
  | { type: "drone"; count: number }
  | { type: "shield" }
  | Night;
export type StormAxis = "row" | "column";

export type CellView = { terrain: Terrain; cost: number | null; min: number; max: number; cable: boolean; linked: boolean; shielded: boolean };
export type VillageView = { cell: number; name: string; people: number; income: number; linked: boolean };
export type GameView = {
  mode: Mode; day: number; credits: number; score: number; over: boolean; station: number;
  storm: { axis: StormAxis; index: number; strikes: number } | null;
  villages: VillageView[]; cells: CellView[]; nights: Night[];
  /** Score de l'adversaire, révélé seulement en fin de partie. */
  griot: number | null;
};

export function neighbours(cell: number): number[] {
  const x = cell % SIZE, y = Math.floor(cell / SIZE), out: number[] = [];
  if (x > 0) out.push(cell - 1);
  if (x < SIZE - 1) out.push(cell + 1);
  if (y > 0) out.push(cell - SIZE);
  if (y < SIZE - 1) out.push(cell + SIZE);
  return out;
}

export function stormBand(storm: { axis: StormAxis; index: number }): number[] {
  return Array.from({ length: SIZE }, (_, k) => (storm.axis === "row" ? storm.index * SIZE + k : k * SIZE + storm.index));
}

export function rankLabel(percent: number): string {
  return percent >= 110 ? "Légende" : percent >= 100 ? "Or" : percent >= 85 ? "Argent" : percent >= 60 ? "Bronze" : "Apprenti";
}
