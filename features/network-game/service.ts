import "server-only";

import { randomInt } from "node:crypto";
import type { NetworkGame } from "@prisma/client";

import { db } from "@/lib/db";
import { viewOf, type GameState } from "./engine";
import type { GameView } from "./rules";
import type { Season } from "./season";

/** Tirage cryptographique : le dépôt est public, une graine courte se retrouverait depuis la carte visible. */
export const secureRandom = () => randomInt(2 ** 32) / 2 ** 32;

export const TRAINING = { season: "training", attempt: 0 } as const;

export type GameDto = { id: string; version: number; ranked: boolean; view: GameView };

export function toDto(row: Pick<NetworkGame, "id" | "version" | "attempt" | "state">): GameDto {
  return { id: row.id, version: row.version, ranked: row.attempt > 0, view: viewOf(row.state as unknown as GameState) };
}

export async function getMyGames(userId: string, season: Season) {
  const rows = await db.networkGame.findMany({
    where: { userId, season: { in: [season.key, TRAINING.season] } },
    orderBy: { attempt: "asc" },
  });
  const ranked = rows.filter((row) => row.attempt > 0);
  const active = ranked.find((row) => !row.finishedAt);
  const training = rows.find((row) => row.attempt === 0 && !row.finishedAt);
  return {
    used: ranked.length,
    best: ranked.reduce<number | null>((best, row) => (row.percent === null ? best : Math.max(best ?? 0, row.percent)), null),
    active: active ? toDto(active) : null,
    training: training ? toDto(training) : null,
  };
}

/** Meilleure partie de chaque membre pour une saison ; à égalité, la première terminée passe devant. */
export async function getStandings(seasonKey: string, take = 10) {
  const rows = await db.networkGame.findMany({
    where: { season: seasonKey, attempt: { gt: 0 }, percent: { not: null } },
    orderBy: [{ percent: "desc" }, { finishedAt: "asc" }],
    distinct: ["userId"],
    take,
    select: { userId: true, percent: true, user: { select: { username: true, name: true } } },
  });
  return rows.map((row) => ({ userId: row.userId, percent: row.percent ?? 0, name: row.user.name ?? `@${row.user.username}` }));
}
