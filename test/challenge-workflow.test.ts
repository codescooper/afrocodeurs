import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  guard: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn(),
  hintDelete: vi.fn(), hintUpsert: vi.fn(), audit: vi.fn(), award: vi.fn(),
}));
vi.mock("@/lib/db", () => {
  const db: Record<string, unknown> = {
    challenge: { findUnique: m.findUnique, findMany: m.findMany, updateMany: m.updateMany, update: m.update },
    challengeHint: { deleteMany: m.hintDelete, upsert: m.hintUpsert },
  };
  db.$transaction = (fn: (tx: unknown) => unknown) => fn(db);
  return { db };
});
vi.mock("@/lib/guard", () => ({ guard: m.guard, invalidMessage: (e: { issues: { message: string }[] }) => e.issues[0]?.message }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));
vi.mock("@/features/audit/log", () => ({ recordAudit: m.audit }));
vi.mock("@/features/reputation/award", () => ({ award: m.award }));
vi.mock("@/features/knowledge/service", () => ({ nextVersion: (d: Date) => d }));

import { GET } from "@/app/api/cron/challenges/route";
import { moderateChallengeAction, updateChallengeAction } from "@/features/challenges/actions";
import { mayEditChallenge, parseScheduleDate } from "@/features/challenges/policy";
import { setThemeAction } from "@/features/themes/actions";
import { themeField } from "@/lib/themes";

const form = (values: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(values)) f.set(k, v); return f; };
const valid = {
  id: "c1", title: "Une énigme corrigée", instructions: "Trouvez le mot caché dans cette suite.", difficulty: "EXPLORER",
  theme: "SECURITY", answer: "", solutionExplanation: "Il fallait lire la première colonne.", hint1: "Regardez mieux.", hint2: "", hint3: "", intent: "submit",
};
const current = { slug: "enigme", title: "Une énigme", status: "REJECTED", authorId: "author", difficulty: "EXPLORER" };

beforeEach(() => {
  vi.resetAllMocks();
  m.guard.mockResolvedValue({ ok: true, user: { id: "author", role: "USER" } });
  m.findUnique.mockResolvedValue(current);
  m.updateMany.mockResolvedValue({ count: 1 });
});

describe("édition d'une énigme", () => {
  it("resoumet une énigme rejetée en gardant la réponse laissée vide", async () => {
    await expect(updateChallengeAction(undefined, form(valid))).rejects.toThrow("redirect:/challenges/enigme");
    const { where, data } = m.updateMany.mock.calls[0][0];
    expect(where).toEqual({ id: "c1", status: "REJECTED" });
    expect(data).toMatchObject({ status: "SUBMITTED", theme: "SECURITY" });
    expect(data).not.toHaveProperty("answerHash");
  });

  it("remplace la réponse sans l'écrire dans l'historique", async () => {
    await expect(updateChallengeAction(undefined, form({ ...valid, answer: "motsecret" }))).rejects.toThrow("redirect:");
    expect(m.updateMany.mock.calls[0][0].data.answerHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(m.audit.mock.calls)).not.toContain("motsecret");
  });

  it("refuse un autre membre, et une énigme qui a changé de statut", async () => {
    m.guard.mockResolvedValue({ ok: true, user: { id: "autre", role: "USER" } });
    expect(await updateChallengeAction(undefined, form(valid))).toHaveProperty("error");
    expect(m.updateMany).not.toHaveBeenCalled();
    m.guard.mockResolvedValue({ ok: true, user: { id: "author", role: "USER" } });
    m.updateMany.mockResolvedValue({ count: 0 });
    expect(await updateChallengeAction(undefined, form(valid))).toHaveProperty("error");
    expect(m.hintDelete).not.toHaveBeenCalled();
  });

  it("laisse la modération corriger une énigme en cours sans changer statut ni difficulté", async () => {
    m.guard.mockResolvedValue({ ok: true, user: { id: "modo", role: "MODERATOR" } });
    m.findUnique.mockResolvedValue({ ...current, status: "PUBLISHED" });
    expect(await updateChallengeAction(undefined, form({ ...valid, difficulty: "MASTER" }))).toHaveProperty("error");
    await expect(updateChallengeAction(undefined, form(valid))).rejects.toThrow("redirect:");
    expect(m.updateMany.mock.calls[0][0].data.status).toBe("PUBLISHED");
  });

  it("n'enregistre jamais la réponse en clair", async () => {
    await expect(updateChallengeAction(undefined, form({ ...valid, mode: "PIXEL_TERMINAL", answer: "motsecret" }))).rejects.toThrow("redirect:");
    const { data } = m.updateMany.mock.calls[0][0];
    expect(JSON.stringify(data)).not.toContain("motsecret");
    expect(data).not.toHaveProperty("completionCode");
    expect(data).not.toHaveProperty("mode");
  });

  it("n'ouvre jamais une énigme terminée à l'édition", () => {
    expect(mayEditChallenge("CLOSED", { isAuthor: true, isStaff: true })).toBe(false);
    expect(mayEditChallenge("SUBMITTED", { isAuthor: true, isStaff: false })).toBe(false);
    expect(mayEditChallenge("DRAFT", { isAuthor: false, isStaff: true })).toBe(false);
  });
});

describe("publication", () => {
  it("publie sans fermer les autres défis et ne crédite l'auteur que si le statut change", async () => {
    await moderateChallengeAction(form({ id: "c1", decision: "publish" }));
    expect(m.updateMany).toHaveBeenCalledTimes(1);
    expect(m.updateMany.mock.calls[0][0].where.id).toBe("c1");
    expect(m.award).toHaveBeenCalledTimes(1);
    m.updateMany.mockResolvedValue({ count: 0 });
    await moderateChallengeAction(form({ id: "c1", decision: "publish" }));
    expect(m.award).toHaveBeenCalledTimes(1);
  });

  it("programme une date future et refuse une date passée", async () => {
    await moderateChallengeAction(form({ id: "c1", decision: "schedule", publishAt: "2999-01-01T08:00" }));
    const { data } = m.updateMany.mock.calls[0][0];
    expect(data.status).toBe("SCHEDULED");
    expect(data.publishAt.toISOString()).toBe("2999-01-01T08:00:00.000Z");
    expect(data.closeAt.toISOString()).toBe("2999-01-08T08:00:00.000Z");
    await expect(moderateChallengeAction(form({ id: "c1", decision: "schedule", publishAt: "2020-01-01T08:00" }))).rejects.toThrow("date-invalide");
    expect(parseScheduleDate("2999-13-45T08:00")).toBeNull();
  });

  it("publie les défis programmés depuis le cron, avec crédit unique", async () => {
    vi.stubEnv("CRON_SECRET", "test-cron");
    m.findMany.mockResolvedValue([{ id: "a", authorId: "u1" }, { id: "b", authorId: "u2" }]);
    m.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 3 });
    const response = await GET(new Request("http://localhost/api/cron/challenges", { headers: { authorization: "Bearer test-cron" } }));
    expect(await response.json()).toEqual({ published: 1, closed: 3 });
    expect(m.award.mock.calls.map((call) => call[0])).toEqual(["u1"]);
    vi.unstubAllEnvs();
  });
});

describe("thèmes communs", () => {
  it("accepte vide ou un thème de la liste, rien d'autre", () => {
    expect(themeField.safeParse("").success).toBe(true);
    expect(themeField.safeParse("AI").success).toBe(true);
    expect(themeField.safeParse("Afrocodeurs").success).toBe(false);
  });

  it("réserve le classement à l'auteur ou à la modération", async () => {
    const data = { entityType: "CHALLENGE", entityId: "c1", theme: "AI" };
    m.guard.mockResolvedValue({ ok: true, user: { id: "autre", role: "USER" } });
    expect(await setThemeAction(undefined, form(data))).toHaveProperty("error");
    expect(m.update).not.toHaveBeenCalled();
    m.guard.mockResolvedValue({ ok: true, user: { id: "modo", role: "MODERATOR" } });
    expect(await setThemeAction(undefined, form(data))).toEqual({ success: true });
    expect(m.update).toHaveBeenCalledWith({ where: { id: "c1" }, data: { theme: "AI" } });
  });
});
