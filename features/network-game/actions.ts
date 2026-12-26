"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { award } from "@/features/reputation/award";
import { db } from "@/lib/db";
import { guard } from "@/lib/guard";
import { createGame, percentOf, play, type GameState } from "./engine";
import { MODE_KEYS, RANKED_GAMES_PER_WEEK, REWARD_PERCENT, type Mode, type MoveEvent } from "./rules";
import { seasonAt } from "./season";
import { secureRandom, toDto, TRAINING, type GameDto } from "./service";

export type GameResponse = { game?: GameDto; event?: MoveEvent; error?: string };

const json = (state: GameState) => state as unknown as Prisma.InputJsonValue;
const isDuplicate = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

const startSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ranked") }),
  z.object({ kind: z.literal("training"), mode: z.enum(MODE_KEYS as [Mode, ...Mode[]]) }),
]);

export async function startGameAction(input: unknown): Promise<GameResponse> {
  const g = await guard({ permission: "challenge:solve", verified: true });
  if (!g.ok) return { error: g.error };
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return { error: "Demande invalide." };
  const userId = g.user.id;

  if (parsed.data.kind === "training") {
    // Une seule ligne d'entraînement par membre, remplacée à chaque nouvelle carte.
    const state = json(createGame(parsed.data.mode, secureRandom));
    const row = await db.networkGame.upsert({
      where: { userId_season_attempt: { userId, ...TRAINING } },
      create: { userId, ...TRAINING, mode: parsed.data.mode, state },
      update: { mode: parsed.data.mode, state, version: { increment: 1 }, score: 0, percent: null, finishedAt: null },
    });
    return { game: toDto(row) };
  }

  const season = seasonAt(new Date());
  const rows = await db.networkGame.findMany({ where: { userId, season: season.key, attempt: { gt: 0 } }, orderBy: { attempt: "asc" } });
  const active = rows.find((row) => !row.finishedAt);
  if (active) return { game: toDto(active) };
  if (rows.length >= RANKED_GAMES_PER_WEEK) return { error: "Vos parties classées de la semaine sont jouées. Rendez-vous lundi !" };
  try {
    const row = await db.networkGame.create({
      data: { userId, season: season.key, attempt: rows.length + 1, mode: season.mode, state: json(createGame(season.mode, secureRandom)) },
    });
    return { game: toDto(row) };
  } catch (error) {
    // Deux clics simultanés : la contrainte d'unicité empêche d'obtenir deux cartes pour la même tentative.
    if (isDuplicate(error)) return { error: "Cette partie vient d’être ouverte ailleurs. Rechargez la page." };
    throw error;
  }
}

const cell = z.number().int().min(0).max(63);
const moveSchema = z.object({
  id: z.string().min(1).max(50),
  version: z.number().int().min(0),
  move: z.discriminatedUnion("type", [
    z.object({ type: z.literal("cable"), cell }),
    z.object({ type: z.literal("drone"), cell }),
    z.object({ type: z.literal("shield"), cell }),
    z.object({ type: z.literal("night") }),
  ]),
});

export async function playMoveAction(input: unknown): Promise<GameResponse> {
  const g = await guard({ permission: "challenge:solve", verified: true });
  if (!g.ok) return { error: g.error };
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return { error: "Coup invalide." };
  const { id, version, move } = parsed.data;
  const mine = { id, userId: g.user.id };

  const row = await db.networkGame.findFirst({ where: mine });
  if (!row) return { error: "Partie introuvable." };
  // Réponse perdue ou second onglet : on renvoie l'état réel sans rejouer le coup.
  if (row.version !== version) return { game: toDto(row), error: "La partie a avancé entre-temps : voici son état actuel." };
  const season = seasonAt(new Date());
  if (row.attempt > 0 && row.season !== season.key) return { error: "Cette semaine est terminée. Une nouvelle saison vous attend." };

  const result = play(row.state as unknown as GameState, move);
  if (!result.ok) return { game: toDto(row), error: result.error };
  const { game, event } = result;
  const percent = game.over ? percentOf(game) : null;
  const { count } = await db.networkGame.updateMany({
    where: { ...mine, version },
    data: { state: json(game), version: { increment: 1 }, score: game.score, percent, finishedAt: game.over ? new Date() : null },
  });
  if (count === 0) {
    const latest = await db.networkGame.findFirst({ where: mine });
    return { game: latest ? toDto(latest) : undefined, error: "La partie a avancé entre-temps : voici son état actuel." };
  }

  if (row.attempt > 0 && percent !== null) {
    if (percent >= REWARD_PERCENT) {
      const earlier = await db.networkGame.count({ where: { userId: g.user.id, season: row.season, attempt: { gt: 0 }, percent: { gte: REWARD_PERCENT }, id: { not: id } } });
      if (earlier === 0) await award(g.user.id, "CHALLENGE_SOLVED", { id: `network-game:${row.season}` });
    }
    revalidatePath("/challenges");
    revalidatePath("/challenges/dernier-kilometre");
  }
  return { game: toDto({ ...row, state: json(game) as Prisma.JsonValue, version: version + 1 }), event };
}
