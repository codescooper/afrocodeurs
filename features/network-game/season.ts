import { MODE_KEYS, type Mode } from "./rules";

const DAY = 86_400_000;
/** Lundi 5 janvier 1970, 00:00 UTC (heure d'Abidjan). */
const FIRST_MONDAY = 4 * DAY;

export type Season = { key: string; mode: Mode; endsAt: Date };

/** Saison de la semaine, du lundi au dimanche. La clé est la date du lundi. */
export function seasonAt(now: Date): Season {
  const week = Math.floor((now.getTime() - FIRST_MONDAY) / (7 * DAY));
  const start = FIRST_MONDAY + week * 7 * DAY;
  return { key: new Date(start).toISOString().slice(0, 10), mode: MODE_KEYS[week % MODE_KEYS.length], endsAt: new Date(start + 7 * DAY) };
}
