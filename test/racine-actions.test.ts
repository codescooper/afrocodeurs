import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => {
  const table = () => ({ findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), upsert: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn(), count: vi.fn() });
  return { guard: vi.fn(), award: vi.fn(), notify: vi.fn(), audit: vi.fn(), limit: vi.fn(), game: table(), level: table() };
});
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { rootGame: m.game, rootChallenge: m.level } }));
vi.mock("@/lib/guard", () => ({ guard: m.guard }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.limit }));
vi.mock("@/features/reputation/award", () => ({ award: m.award }));
vi.mock("@/features/notifications/notify", () => ({ notify: m.notify }));
vi.mock("@/features/audit/log", () => ({ recordAudit: m.audit }));

import { deleteRootChallengeAction, moderateRootChallengeAction, playRootAction, saveRootChallengeAction, startRootGameAction, submitRootChallengeAction, testRootChallengeAction } from "@/features/racine/actions";
import { clean, create, run, seeded } from "@/features/racine/engine";
import { NIVEAUX_OFFERTS } from "@/features/racine/levels";
import { fingerprint, getPlayable } from "@/features/racine/service";

const level = clean({
  title: "Ma porte", story: "Ouvrez.", seve: 20, vars: [{ name: "mot", kind: "mot" }],
  files: [{ path: "/home/ananse/note", text: "secret : {{mot}}" }],
  goals: [{ kind: "present", path: "/home/ananse/{{mot}}", label: "Créer le fichier" }],
});
const print = fingerprint(level);
const challenge = (over = {}) => ({ id: "c1", slug: "ma-porte", title: "Ma porte", level: "Facile", authorId: "auteur", status: "PUBLISHED", data: level, proof: print, record: 2, updatedAt: new Date(0), publishedAt: null, ...over });
const fresh = () => create(level, seeded(4));
const game = (over = {}) => ({ id: "g1", userId: "u1", levelKey: "c1", challengeId: "c1", test: false, print, state: fresh(), version: 0, best: null, solvedAt: null, finishedAt: null, challenge: challenge(), ...over });
const as = (id: string, role = "USER") => m.guard.mockResolvedValue({ ok: true, user: { id, role } });
const line = (text: string, version = 0) => playRootAction({ id: "g1", version, move: { type: "line", line: text } });
const winning = () => { const state = fresh() as unknown as { vars: { mot: string } }; return `touch ${state.vars.mot}`; };
const form = (values: Record<string, string>) => { const data = new FormData(); for (const [key, value] of Object.entries(values)) data.set(key, value); return data; };

beforeEach(() => {
  vi.resetAllMocks();
  as("u1");
  m.limit.mockReturnValue({ ok: true });
  for (const table of [m.game, m.level]) { table.updateMany.mockResolvedValue({ count: 1 }); table.deleteMany.mockResolvedValue({ count: 1 }); table.count.mockResolvedValue(0); }
  m.game.upsert.mockImplementation(async ({ create: data }) => ({ id: "g1", version: 0, best: null, ...data }));
});

describe("partie", () => {
  it("refuse un visiteur et une cadence trop rapide", async () => {
    m.guard.mockResolvedValueOnce({ ok: false, error: "Vous devez être connecté." });
    expect((await line("ls")).error).toMatch(/connecté/);
    m.limit.mockReturnValue({ ok: false });
    expect((await line("ls")).error).toMatch(/Doucement/);
    expect(m.game.updateMany).not.toHaveBeenCalled();
  });

  it("n'envoie jamais le secret, la solution ni les fichiers non découverts", async () => {
    m.game.findUnique.mockResolvedValue(null);
    m.level.findUnique.mockResolvedValue(challenge());
    const started = await startRootGameAction({ slug: "ma-porte", fresh: false });
    const secret = m.game.upsert.mock.calls[0][0].create.state.vars.mot as string;
    expect(JSON.stringify(started)).not.toContain(secret);
    expect(JSON.stringify(started)).not.toMatch(/"(vars|sol|fs|state)"/);
    m.game.findFirst.mockResolvedValue(game());
    expect(JSON.stringify(await line("ls"))).not.toMatch(/"(vars|sol|fs|state)"/);
  });

  it("enregistre le coup sous condition de version et rend l'état réel sinon", async () => {
    m.game.findFirst.mockResolvedValue(game());
    const played = await line("ls");
    expect(played.game!.version).toBe(1);
    expect(m.game.updateMany.mock.calls[0][0].where).toEqual({ id: "g1", userId: "u1", version: 0 });
    m.game.findFirst.mockResolvedValue(game({ version: 5 }));
    const stale = await line("ls", 4);
    expect(stale.error).toMatch(/avancé ailleurs/);
    expect(stale.game!.version).toBe(5);
    m.game.findFirst.mockResolvedValue(game());
    m.game.updateMany.mockResolvedValue({ count: 0 });
    expect((await line("ls")).error).toMatch(/avancé ailleurs/);
  });

  it("une faute de frappe ne coûte rien et n'écrit rien", async () => {
    m.game.findFirst.mockResolvedValue(game());
    expect((await line("sl")).out!.length).toBeGreaterThan(0);
    expect(m.game.updateMany).not.toHaveBeenCalled();
  });

  it("la réputation ne tombe qu'à la première réussite, et jamais sur son propre défi", async () => {
    m.game.findFirst.mockResolvedValue(game());
    expect((await line(winning())).game!.view.status).toBe("won");
    expect(m.award).toHaveBeenCalledTimes(1);
    expect(m.award.mock.calls[0].slice(0, 2)).toEqual(["u1", "CHALLENGE_SOLVED"]);
    m.award.mockClear();
    m.game.findFirst.mockResolvedValue(game({ solvedAt: new Date(), best: 1 }));
    await line(winning());
    m.game.findFirst.mockResolvedValue(game({ challenge: challenge({ authorId: "u1" }) }));
    await line(winning());
    m.game.findFirst.mockResolvedValue(game({ levelKey: "grenier", challengeId: null, challenge: null }));
    await line(winning());
    expect(m.award).not.toHaveBeenCalled();
  });

  it("deux envois simultanés de la commande gagnante ne paient qu'une fois", async () => {
    m.game.findFirst.mockResolvedValue(game());
    m.game.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValue({ count: 0 });
    await Promise.all([line(winning()), line(winning())]);
    expect(m.award).toHaveBeenCalledTimes(1);
  });

  it("un défi retiré ne se joue plus, sauf par son auteur et la modération", async () => {
    m.game.findFirst.mockResolvedValue(game({ challenge: challenge({ status: "REJECTED" }) }));
    expect((await line("ls")).error).toMatch(/plus disponible/);
    m.level.findUnique.mockResolvedValue(challenge({ status: "SUBMITTED" }));
    expect(await getPlayable("ma-porte", null)).toBeNull();
    expect(await getPlayable("ma-porte", { id: "u1", role: "USER" })).toBeNull();
    expect(await getPlayable("ma-porte", { id: "auteur", role: "USER" })).not.toBeNull();
    expect(await getPlayable("ma-porte", { id: "x", role: "MODERATOR" })).not.toBeNull();
  });

  it("les défis d'initiation se lancent sans base de défis", async () => {
    for (const { id } of NIVEAUX_OFFERTS) expect((await startRootGameAction({ slug: id, fresh: true })).game!.view.status).toBe("play");
    expect(m.level.findUnique).not.toHaveBeenCalled();
  });
});

describe("atelier", () => {
  it("l'empreinte survit au rangement des clés par PostgreSQL", () => {
    const sort = (value: unknown): unknown => Array.isArray(value) ? value.map(sort) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.length - b.length || (a < b ? -1 : 1)).map(([key, item]) => [key, sort(item)])) : value;
    expect(fingerprint(clean(sort(level)))).toBe(print);
    for (const { level: official } of NIVEAUX_OFFERTS) expect(fingerprint(clean(sort(clean(official))))).toBe(fingerprint(clean(official)));
  });

  it("n'écrit que dans ses propres brouillons", async () => {
    m.level.findFirst.mockResolvedValue(null);
    expect((await saveRootChallengeAction({ id: "c1", level })).error).toBeTruthy();
    expect(m.level.findFirst.mock.calls[0][0].where).toMatchObject({ id: "c1", authorId: "u1", status: { in: ["DRAFT", "REJECTED"] } });
    expect(m.level.updateMany).not.toHaveBeenCalled();
    await deleteRootChallengeAction({ id: "c1" });
    expect(m.level.deleteMany.mock.calls[0][0].where).toMatchObject({ authorId: "u1", status: { in: ["DRAFT", "REJECTED"] } });
  });

  it("limite les brouillons et réserve les adresses du site", async () => {
    m.level.count.mockResolvedValueOnce(20);
    expect((await saveRootChallengeAction({ level })).error).toMatch(/20/);
    m.level.create.mockImplementation(async ({ data }) => ({ ...data, id: "n" }));
    await saveRootChallengeAction({ level: { ...level, title: "Atelier" } });
    expect(m.level.create.mock.calls[0][0].data.slug).toBe("atelier-2");
  });

  it("gagner son essai enregistre la preuve de la version jouée, sans réputation", async () => {
    as("auteur");
    const own = game({ userId: "auteur", test: true, challenge: challenge({ status: "DRAFT", proof: null }) });
    const read = run(own.state, "cat note").state;
    m.game.findFirst.mockResolvedValue({ ...own, state: read });
    const won = await line(winning());
    expect(won.proof).toMatchObject({ ok: true, record: 2 });
    expect(m.level.updateMany.mock.calls[0][0]).toEqual({ where: { id: "c1", authorId: "auteur" }, data: { proof: print, record: 2 } });
    expect(m.award).not.toHaveBeenCalled();
    m.level.updateMany.mockClear();
    m.game.findFirst.mockResolvedValue({ ...own, state: read, print: "ancienne version" });
    await line(winning());
    expect(m.level.updateMany).not.toHaveBeenCalled();
  });

  it("ne propose que la version gagnée", async () => {
    m.level.findFirst.mockResolvedValue(challenge({ status: "DRAFT", proof: "autre" }));
    expect((await submitRootChallengeAction({ id: "c1" })).error).toMatch(/Gagnez/);
    expect(m.level.updateMany).not.toHaveBeenCalled();
    m.level.findFirst.mockResolvedValue(challenge({ status: "DRAFT" }));
    expect(await submitRootChallengeAction({ id: "c1" })).toEqual({});
    expect(m.level.updateMany.mock.calls[0][0].data.status).toBe("SUBMITTED");
  });

  it("ne lance pas l'essai d'un défi incomplet", async () => {
    m.level.findFirst.mockResolvedValue(challenge({ status: "DRAFT", data: { title: "vide" } }));
    expect((await testRootChallengeAction({ id: "c1" })).error).toBeTruthy();
    expect(m.game.upsert).not.toHaveBeenCalled();
  });
});

describe("modération", () => {
  it("refuse un membre ordinaire", async () => {
    m.guard.mockResolvedValue({ ok: false, error: "non" });
    await moderateRootChallengeAction(form({ id: "c1", decision: "publish" }));
    expect(m.guard).toHaveBeenCalledWith({ permission: "challenge:moderate" });
    expect(m.level.updateMany).not.toHaveBeenCalled();
  });

  it("publie, récompense une seule fois et prévient l'auteur", async () => {
    m.level.findUnique.mockResolvedValue(challenge({ status: "SUBMITTED" }));
    await moderateRootChallengeAction(form({ id: "c1", decision: "publish" }));
    expect(m.level.updateMany.mock.calls[0][0]).toMatchObject({ where: { id: "c1", status: "SUBMITTED" }, data: { status: "PUBLISHED" } });
    expect(m.award).toHaveBeenCalledTimes(1);
    expect(m.notify.mock.calls[0][0]).toMatchObject({ userId: "auteur", link: "/challenges/racine/ma-porte" });
    m.level.findUnique.mockResolvedValue(challenge({ status: "SUBMITTED", publishedAt: new Date() }));
    await moderateRootChallengeAction(form({ id: "c1", decision: "publish" }));
    expect(m.award).toHaveBeenCalledTimes(1);
  });

  it("un brouillon ne peut pas être publié directement, et le renvoi garde l'explication", async () => {
    m.level.findUnique.mockResolvedValue(challenge({ status: "DRAFT" }));
    await moderateRootChallengeAction(form({ id: "c1", decision: "publish" }));
    expect(m.level.updateMany).not.toHaveBeenCalled();
    m.level.findUnique.mockResolvedValue(challenge({ status: "SUBMITTED" }));
    await moderateRootChallengeAction(form({ id: "c1", decision: "reject", note: "Histoire à préciser" }));
    expect(m.level.updateMany.mock.calls[0][0].data).toMatchObject({ status: "REJECTED", reviewNote: "Histoire à préciser" });
    expect(m.award).not.toHaveBeenCalled();
  });
});
