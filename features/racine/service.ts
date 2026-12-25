import "server-only";

import { createHash, randomInt } from "node:crypto";
import type { Prisma, RootGame } from "@prisma/client";

import type { SessionUser } from "@/lib/guard";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { clean, create, problems, viewOf } from "./engine";
import { NIVEAUX_OFFERTS } from "./levels";

/** Tirage cryptographique : le moteur est public, une graine courte se retrouverait. */
export const secureInt = (n: number) => randomInt(n);

export type Level = ReturnType<typeof clean>;
export type State = ReturnType<typeof create>;
export type View = ReturnType<typeof viewOf>;
export type GameDto = { id: string; version: number; view: View; best: number | null };
export type Problem = { tab: string; msg: string };

/** Empreinte d'un défi. `clean` remet les champs dans l'ordre, que PostgreSQL ne conserve pas. */
export const fingerprint = (level: Level) => createHash("sha256").update(JSON.stringify(level)).digest("hex");

export const levelProblems = (level: Level) => problems(level) as Problem[];

export const toDto = (row: Pick<RootGame, "id" | "version" | "state" | "best">): GameDto =>
  ({ id: row.id, version: row.version, view: viewOf(row.state as unknown as State), best: row.best });

export type Playable = { key: string; slug: string; challengeId: string | null; authorId: string | null; published: boolean; record: number; level: Level };

/** Défi jouable par ce visiteur : initiation et publiés pour tous, les autres pour l'auteur et la modération. */
export async function getPlayable(slug: string, user?: Pick<SessionUser, "id" | "role"> | null): Promise<Playable | null> {
  const official = NIVEAUX_OFFERTS.find((item) => item.id === slug);
  if (official) return { key: official.id, slug, challengeId: null, authorId: null, published: true, record: official.record, level: clean(official.level) };
  const row = await db.rootChallenge.findUnique({ where: { slug } });
  if (!row || !mayPlay(row, user)) return null;
  const level = clean(row.data);
  // Un défi incomplet ne se lance pas, même pour son auteur.
  if (levelProblems(level).length > 0) return null;
  return { key: row.id, slug, challengeId: row.id, authorId: row.authorId, published: row.status === "PUBLISHED", record: row.record ?? 1, level };
}

export function mayPlay(row: { status: string; authorId: string }, user?: Pick<SessionUser, "id" | "role"> | null) {
  return row.status === "PUBLISHED" || Boolean(user && (row.authorId === user.id || can(user.role, "challenge:moderate")));
}

/** Aperçu d'une partie qui commence : rien de caché, sert aux vignettes. */
export const previewOf = (level: Level): View => viewOf(create(level, secureInt));

export async function getPublished(take = 60) {
  return db.rootChallenge.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
    take,
    select: { id: true, slug: true, title: true, level: true, record: true, data: true, author: { select: { username: true, name: true } }, _count: { select: { games: { where: { test: false, solvedAt: { not: null } } } } } },
  });
}

export async function getMyBests(userId: string) {
  const rows = await db.rootGame.findMany({ where: { userId, test: false, best: { not: null } }, select: { levelKey: true, best: true } });
  return new Map(rows.map((row) => [row.levelKey, row.best!]));
}

/** Meilleurs joueurs d'un défi. L'auteur connaît la solution : il n'y figure pas. */
export async function getLevelStandings(challengeId: string, authorId: string) {
  const rows = await db.rootGame.findMany({
    where: { challengeId, test: false, best: { not: null }, userId: { not: authorId } },
    orderBy: [{ best: "asc" }, { solvedAt: "asc" }],
    take: 10,
    select: { userId: true, best: true, user: { select: { username: true, name: true } } },
  });
  return rows.map((row) => ({ userId: row.userId, best: row.best!, name: row.user.name ?? `@${row.user.username}` }));
}

export const asJson = (value: unknown) => value as Prisma.InputJsonValue;
