import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ guard: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), upsert: vi.fn(), updateMany: vi.fn(), count: vi.fn(), award: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { networkGame: { findMany: m.findMany, findFirst: m.findFirst, create: m.create, upsert: m.upsert, updateMany: m.updateMany, count: m.count } } }));
vi.mock("@/lib/guard", () => ({ guard: m.guard }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/reputation/award", () => ({ award: m.award }));

import { playMoveAction, startGameAction } from "@/features/network-game/actions";
import { createGame, griotDay, percentOf, play, viewOf, type GameState } from "@/features/network-game/engine";
import { DAYS, MODE_KEYS, type Move } from "@/features/network-game/rules";
import { seasonAt } from "@/features/network-game/season";

function seeded(seed: number) {
  let h = seed;
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
const finish = (game: GameState) => { while (!game.over) game = griotDay(game); return game; };

describe("moteur de Dernier Kilomètre", () => {
  it.each(MODE_KEYS)("respecte les règles sur des parties au hasard (%s)", (mode) => {
    for (let seed = 1; seed <= 15; seed++) {
      const random = seeded(seed);
      let game = createGame(mode, random);
      expect(Object.keys(game.villages)).toHaveLength(9);
      while (!game.over) {
        for (let k = 0; k < 25; k++) {
          const move = { type: (["cable", "drone", "shield"] as const)[Math.floor(random() * 3)], cell: Math.floor(random() * 70) - 3 };
          const before = JSON.stringify(game), result = play(game, move);
          expect(JSON.stringify(game)).toBe(before);
          if (result.ok) { expect(result.game.credits).toBeLessThan(game.credits); expect(result.game.credits).toBeGreaterThanOrEqual(0); game = result.game; }
        }
        const shields = Object.keys(game.shields).map(Number), night = play(game, { type: "night" });
        if (!night.ok || night.event.type !== "night") throw new Error("nuit refusée");
        for (const cell of night.event.cut) { expect(shields).not.toContain(cell); expect(game.villages[cell]).toBeUndefined(); expect(cell).not.toBe(game.station); }
        game = night.game;
      }
      expect(game.nights).toHaveLength(DAYS);
      expect(game.score).toBe(game.nights.reduce((sum, n) => sum + n.people, 0));
      expect(play(game, { type: "night" }).ok).toBe(false);
    }
  });

  it("ne montre au joueur ni prix caché, ni orage à venir, ni score du Griot", () => {
    const game = createGame("normal", seeded(7)), view = viewOf(game);
    view.cells.forEach((cell, i) => { if (!game.known[i]) { expect(cell.cost).toBeNull(); expect(cell.min).toBeLessThan(cell.max); } });
    expect(view.griot).toBeNull();
    expect(Object.keys(view.storm!).sort()).toEqual(["axis", "index", "strikes"]);
    expect(view.storm!.strikes).toBe(4);
    // Changer tout ce qui est caché ne change rien à ce que voit le joueur.
    const other: GameState = { ...game, griot: 1, costs: game.costs.map((c, i) => (game.known[i] ? c : 99)), storms: game.storms.map((s, i) => (i === 0 ? { ...s, strikes: [0, 1, 2, 3] } : { axis: "row", index: 0, strikes: [] })) };
    expect(viewOf(other)).toEqual(view);
  });

  it("note le Griot à 100 % sur sa propre carte", () => {
    for (const mode of MODE_KEYS) expect(percentOf(finish(createGame(mode, seeded(3))))).toBe(100);
  });
});

describe("saisons", () => {
  it("change le lundi à minuit, heure d'Abidjan", () => {
    const sunday = seasonAt(new Date("2026-12-27T23:59:59Z")), monday = seasonAt(new Date("2026-12-28T00:00:00Z"));
    expect(sunday.key).toBe("2026-12-21");
    expect(sunday.endsAt.toISOString()).toBe("2026-12-28T00:00:00.000Z");
    expect(monday.key).toBe("2026-12-28");
    expect(monday.mode).not.toBe(sunday.mode);
  });
});

describe("actions serveur", () => {
  const key = seasonAt(new Date()).key;
  const row = (state: GameState, extra = {}) => ({ id: "g1", userId: "u1", season: key, attempt: 1, version: 3, state, finishedAt: null, percent: null, ...extra });
  const fresh = createGame("normal", seeded(11));
  const send = (move: Move | object, version = 3) => playMoveAction({ id: "g1", version, move });
  beforeEach(() => {
    vi.resetAllMocks();
    m.guard.mockResolvedValue({ ok: true, user: { id: "u1", role: "USER" } });
    m.updateMany.mockResolvedValue({ count: 1 });
    m.count.mockResolvedValue(0);
  });

  it("refuse un visiteur", async () => {
    m.guard.mockResolvedValue({ ok: false, error: "Vous devez être connecté." });
    expect(await startGameAction({ kind: "ranked" })).toEqual({ error: "Vous devez être connecté." });
    expect(await send({ type: "night" })).toEqual({ error: "Vous devez être connecté." });
  });

  it("limite à trois parties classées et rend la partie déjà ouverte", async () => {
    m.findMany.mockResolvedValue([1, 2, 3].map((attempt) => row(fresh, { attempt, finishedAt: new Date(), percent: 80 })));
    expect((await startGameAction({ kind: "ranked" })).error).toMatch("lundi");
    m.findMany.mockResolvedValue([row(fresh)]);
    expect((await startGameAction({ kind: "ranked" })).game?.id).toBe("g1");
    expect(m.create).not.toHaveBeenCalled();
  });

  it("n'envoie jamais l'état complet au navigateur", async () => {
    m.findMany.mockResolvedValue([]);
    m.create.mockImplementation(async ({ data }) => ({ ...data, id: "g1", version: 0 }));
    const { game } = await startGameAction({ kind: "ranked" });
    expect(Object.keys(game!).sort()).toEqual(["id", "ranked", "version", "view"]);
    expect(JSON.stringify(game)).not.toMatch(/storms|costs|known/);
  });

  it("ne rejoue pas un coup déjà pris en compte", async () => {
    m.findFirst.mockResolvedValue(row(fresh));
    const response = await send({ type: "night" }, 2);
    expect(response.game?.version).toBe(3);
    expect(m.updateMany).not.toHaveBeenCalled();
  });

  it("ne cherche la partie que chez son joueur, et refuse un coup mal formé", async () => {
    m.findFirst.mockResolvedValue(null);
    expect((await send({ type: "night" })).error).toBe("Partie introuvable.");
    expect(m.findFirst.mock.calls[0][0].where).toEqual({ id: "g1", userId: "u1" });
    expect((await send({ type: "cable", cell: 64 })).error).toBe("Coup invalide.");
  });

  it("refuse un coup classé d'une semaine passée", async () => {
    m.findFirst.mockResolvedValue(row(fresh, { season: "2020-01-06" }));
    expect((await send({ type: "night" })).error).toMatch("terminée");
    expect(m.updateMany).not.toHaveBeenCalled();
  });

  it("enregistre le résultat final et ne récompense qu'une fois par semaine", async () => {
    let last = fresh;
    for (;;) { const next = griotDay(last); if (next.over) break; last = next; }
    m.findFirst.mockResolvedValue(row(last));
    const { game } = await send({ type: "night" });
    expect(game?.view.griot).toBe(fresh.griot);
    expect(m.updateMany.mock.calls[0][0].data.percent).toBeGreaterThanOrEqual(60);
    expect(m.award).toHaveBeenCalledTimes(1);
    m.count.mockResolvedValue(1);
    await send({ type: "night" });
    expect(m.award).toHaveBeenCalledTimes(1);
    m.count.mockResolvedValue(0);
    m.findFirst.mockResolvedValue(row(last, { attempt: 0, season: "training" }));
    await send({ type: "night" });
    expect(m.award).toHaveBeenCalledTimes(1);
  });
});
