import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  queryRaw: vi.fn(),
  executeRaw: vi.fn(),
  create: vi.fn(),
  updateMany: vi.fn(),
  audit: vi.fn(),
  notify: vi.fn(),
  award: vi.fn(),
}));

const tx = vi.hoisted(() => ({ marker: "transaction-client" }) as Record<string, unknown>);
vi.mock("@/lib/db", () => {
  const knowledge = { findUnique: mocks.findUnique, findFirst: mocks.findFirst, create: mocks.create, updateMany: mocks.updateMany };
  Object.assign(tx, { knowledge, $queryRaw: mocks.queryRaw });
  return { db: { knowledge, $executeRaw: mocks.executeRaw, $transaction: (fn: (client: unknown) => unknown) => fn(tx) } };
});
vi.mock("@/lib/guard", () => ({ invalidMessage: (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "invalide" }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/audit/log", () => ({ recordAudit: mocks.audit }));
vi.mock("@/features/notifications/notify", () => ({ notify: mocks.notify }));
vi.mock("@/features/reputation/award", () => ({ award: mocks.award }));

import { createKnowledge, moderateKnowledge, recordKnowledgeView, setKnowledgeCover, submitOwnDraft, updateOwnKnowledge } from "@/features/knowledge/service";

const cover = "https://afrocodeurs.org/uploads/2026/12/0f8fad5b-d9cb-469f-a165-70867728950e.webp";

const readAt = new Date("2026-12-02T10:00:00Z");
const draft = {
  authorId: "author", status: "DRAFT", slug: "mon-article", updatedAt: readAt, title: "Mon article", summary: null,
  content: "Un contenu suffisamment long.", type: "ARTICLE", language: "fr", level: null, externalUrl: "https://example.com",
  provider: null, durationMinutes: null, isFree: true,
};
const submitted = { authorId: "author", title: "Mon article", slug: "mon-article", status: "SUBMITTED", updatedAt: readAt };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://afrocodeurs.org");
  mocks.updateMany.mockResolvedValue({ count: 1 });
});

describe("knowledge service", () => {
  it("counts a view without touching updatedAt, so the version read by the page stays valid", async () => {
    await recordKnowledgeView("k1");
    expect(mocks.updateMany).not.toHaveBeenCalled();
    const [strings, ...values] = mocks.executeRaw.mock.calls[0];
    const sql = (strings as string[]).join("?");
    expect(sql).toContain(`"views" = "views" + 1`);
    expect(sql).toContain(`'PUBLISHED'`);
    expect(sql).not.toContain("updatedAt");
    expect(values).toEqual(["k1"]);
  });

  it("creates a draft and writes the MCP audit entry in the same transaction", async () => {
    mocks.findUnique.mockResolvedValue(null);
    mocks.create.mockImplementation(({ data }) => Promise.resolve({ id: "k1", updatedAt: readAt, ...data }));
    const result = await createKnowledge(
      "author",
      { title: "Mon article", content: "Un contenu suffisamment long.", type: "ARTICLE", externalUrl: "" },
      { submit: false, origin: { via: "mcp", tokenId: "tok" } },
    );
    expect(result).toMatchObject({ ok: true, status: "DRAFT" });
    expect(mocks.create.mock.calls[0][0].data).toMatchObject({ authorId: "author", status: "DRAFT" });
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ metadata: { via: "mcp", tokenId: "tok" } }), tx);
  });

  it("retries with a new slug when a concurrent create took the same one", async () => {
    const taken = new Set<string>();
    mocks.findUnique.mockImplementation(({ where }) => Promise.resolve(taken.has(where.slug) ? { id: "other" } : null));
    mocks.create
      .mockImplementationOnce(({ data }) => {
        taken.add(data.slug); // l'autre requête a pris ce slug entre la lecture et l'insertion
        return Promise.reject(Object.assign(new Error("unique"), { code: "P2002" }));
      })
      .mockImplementation(({ data }) => Promise.resolve({ id: "k2", updatedAt: readAt, ...data }));
    const result = await createKnowledge("author", { title: "Mon article", content: "Un contenu suffisamment long.", type: "ARTICLE" }, { submit: false });
    expect(result.ok).toBe(true);
    const [first, second] = mocks.create.mock.calls.map((c) => c[0].data.slug);
    expect(second).not.toBe(first);
    expect(result).toMatchObject({ slug: second });
  });

  it("returns an identical recent creation under a member lock instead of duplicating it", async () => {
    mocks.findFirst.mockResolvedValue({ id: "k1", slug: "mon-article", status: "DRAFT", updatedAt: readAt });
    const result = await createKnowledge(
      "author",
      { title: "Mon article", content: "Un contenu suffisamment long.", type: "ARTICLE" },
      { submit: false, dedupeWindowMs: 600_000 },
    );
    expect(result).toMatchObject({ ok: true, id: "k1", duplicate: true });
    expect(mocks.queryRaw).toHaveBeenCalledTimes(1);
    const where = mocks.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({ authorId: "author", title: "Mon article", content: "Un contenu suffisamment long.", type: "ARTICLE", language: "fr", summary: null, externalUrl: null });
    expect(where).not.toHaveProperty("status");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("rejects non-http external links", async () => {
    const result = await createKnowledge("author", { title: "Mon article", content: "Un contenu suffisamment long.", type: "ARTICLE", externalUrl: "data:text/html,<b>x</b>" }, { submit: false });
    expect(result.ok).toBe(false);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("refuses to edit someone else's resource", async () => {
    mocks.findUnique.mockResolvedValue({ ...draft, authorId: "other" });
    const result = await updateOwnKnowledge("author", "k1", { title: "Titre piraté" }, { submit: false });
    expect(result.ok).toBe(false);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("refuses to edit a published resource", async () => {
    mocks.findUnique.mockResolvedValue({ ...draft, status: "PUBLISHED" });
    const result = await updateOwnKnowledge("author", "k1", { title: "Nouveau titre" }, { submit: true });
    expect(result.ok).toBe(false);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("writes only supplied fields, guarded by owner, status and read version", async () => {
    mocks.findUnique.mockResolvedValueOnce(draft).mockResolvedValueOnce({ updatedAt: new Date() });
    const result = await updateOwnKnowledge("author", "k1", { title: "Nouveau titre" }, { submit: true });
    expect(result).toMatchObject({ ok: true, status: "SUBMITTED" });
    const call = mocks.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ id: "k1", authorId: "author", updatedAt: readAt, status: { in: ["DRAFT", "SUBMITTED", "REJECTED"] } });
    expect(call.data).toEqual({ title: "Nouveau titre", status: "SUBMITTED", updatedAt: expect.any(Date) });
    expect(call.data.updatedAt.getTime()).toBeGreaterThan(readAt.getTime());
  });

  it("refuses an edit based on an older version than the stored one", async () => {
    mocks.findUnique.mockResolvedValue(draft);
    const result = await updateOwnKnowledge("author", "k1", { title: "Nouveau titre" }, { submit: false, expectedUpdatedAt: new Date("2026-12-02T09:00:00Z") });
    expect(result.ok).toBe(false);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("does not revalidate an unchanged legacy link on unrelated edits", async () => {
    mocks.findUnique.mockResolvedValueOnce({ ...draft, externalUrl: "ftp://old.example/file" }).mockResolvedValueOnce({ updatedAt: new Date() });
    const result = await updateOwnKnowledge("author", "k1", { title: "Nouveau titre" }, { submit: false });
    expect(result.ok).toBe(true);
    expect(mocks.updateMany.mock.calls[0][0].data).not.toHaveProperty("externalUrl");
  });

  it("clears the external link with an empty string", async () => {
    mocks.findUnique.mockResolvedValueOnce(draft).mockResolvedValueOnce({ updatedAt: new Date() });
    await updateOwnKnowledge("author", "k1", { externalUrl: "" }, { submit: false });
    expect(mocks.updateMany.mock.calls[0][0].data).toEqual({ externalUrl: null, status: "DRAFT", updatedAt: expect.any(Date) });
  });

  it("reports a conflict when the resource changed since it was read", async () => {
    mocks.findUnique.mockResolvedValue(draft);
    mocks.updateMany.mockResolvedValue({ count: 0 });
    const result = await updateOwnKnowledge("author", "k1", { title: "Nouveau titre" }, { submit: false });
    expect(result.ok).toBe(false);
    expect(mocks.audit).not.toHaveBeenCalled();
  });

  it("submits the author's draft as read, without changing its content", async () => {
    mocks.findUnique
      .mockResolvedValueOnce({ authorId: "author", status: "DRAFT" })
      .mockResolvedValueOnce(draft)
      .mockResolvedValueOnce({ updatedAt: new Date() });
    const result = await submitOwnDraft("author", "k1", { expectedUpdatedAt: readAt });
    expect(result).toMatchObject({ ok: true, slug: "mon-article", status: "SUBMITTED" });
    const call = mocks.updateMany.mock.calls[0][0];
    expect(call.where).toMatchObject({ id: "k1", authorId: "author", updatedAt: readAt });
    expect(call.data).toEqual({ status: "SUBMITTED", updatedAt: expect.any(Date) });
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.objectContaining({ before: expect.objectContaining({ status: "DRAFT" }), after: expect.objectContaining({ status: "SUBMITTED" }) }),
      tx,
    );
  });

  it("refuses to submit someone else's draft or a resource that is not a draft", async () => {
    mocks.findUnique.mockResolvedValueOnce({ authorId: "other", status: "DRAFT" });
    expect((await submitOwnDraft("author", "k1", { expectedUpdatedAt: readAt })).ok).toBe(false);
    for (const status of ["SUBMITTED", "REJECTED", "PUBLISHED"]) {
      mocks.findUnique.mockResolvedValueOnce({ authorId: "author", status });
      expect((await submitOwnDraft("author", "k1", { expectedUpdatedAt: readAt })).ok).toBe(false);
    }
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("refuses to submit a draft that changed since the author read it, or that is too short", async () => {
    mocks.findUnique.mockResolvedValueOnce({ authorId: "author", status: "DRAFT" }).mockResolvedValueOnce(draft);
    expect((await submitOwnDraft("author", "k1", { expectedUpdatedAt: new Date("2026-12-02T09:00:00Z") })).ok).toBe(false);
    mocks.findUnique.mockResolvedValueOnce({ authorId: "author", status: "DRAFT" }).mockResolvedValueOnce({ ...draft, content: "Trop court" });
    expect((await submitOwnDraft("author", "k1", { expectedUpdatedAt: readAt })).ok).toBe(false);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("only moderates submitted resources and rewards once", async () => {
    mocks.findUnique.mockResolvedValue({ ...submitted, status: "PUBLISHED" });
    mocks.updateMany.mockResolvedValue({ count: 0 });
    const result = await moderateKnowledge("mod", "k1", "publish");
    expect(result.ok).toBe(false);
    expect(mocks.updateMany.mock.calls[0][0].where).toEqual({ id: "k1", status: "SUBMITTED", updatedAt: readAt });
    expect(mocks.award).not.toHaveBeenCalled();
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it("refuses to publish a version other than the one reviewed", async () => {
    mocks.findUnique.mockResolvedValue({ ...submitted, updatedAt: new Date("2026-12-02T10:05:00Z") });
    const result = await moderateKnowledge("mod", "k1", "publish", { expectedUpdatedAt: readAt });
    expect(result.ok).toBe(false);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("publishes the reviewed version and notifies its author", async () => {
    mocks.findUnique.mockResolvedValueOnce(submitted).mockResolvedValueOnce({ updatedAt: new Date() });
    const result = await moderateKnowledge("mod", "k1", "publish", { expectedUpdatedAt: readAt });
    expect(result).toMatchObject({ ok: true, status: "PUBLISHED" });
    expect(mocks.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: "author", type: "KNOWLEDGE_PUBLISHED" }));
    expect(mocks.award).toHaveBeenCalledTimes(1);
  });

  it("keeps an applied decision successful and still rewards when the notification fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.findUnique.mockResolvedValueOnce(submitted).mockResolvedValueOnce({ updatedAt: new Date() });
    mocks.notify.mockRejectedValueOnce(new Error("push down"));
    const result = await moderateKnowledge("mod", "k1", "publish");
    expect(result).toMatchObject({ ok: true, status: "PUBLISHED" });
    expect(mocks.audit).toHaveBeenCalledWith(expect.anything(), tx);
    expect(mocks.award).toHaveBeenCalledTimes(1);
    expect(mocks.updateMany.mock.calls[0][0].data.updatedAt.getTime()).toBeGreaterThan(readAt.getTime());
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("stores an uploaded cover and refuses one hosted elsewhere", async () => {
    mocks.findUnique.mockResolvedValue(null);
    mocks.create.mockImplementation(({ data }) => Promise.resolve({ id: "k1", updatedAt: readAt, ...data }));
    const base = { title: "Mon article", content: "Un contenu suffisamment long.", type: "ARTICLE" };
    const foreign = await createKnowledge("author", { ...base, coverImageUrl: "https://evil.example/x.png" }, { submit: false });
    expect(foreign.ok).toBe(false);
    expect(mocks.create).not.toHaveBeenCalled();
    const good = await createKnowledge("author", { ...base, coverImageUrl: cover }, { submit: false });
    expect(good.ok).toBe(true);
    expect(mocks.create.mock.calls[0][0].data.coverImageUrl).toBe(cover);
  });

  it("lets the author change the cover of a published resource, versioned and audited", async () => {
    mocks.findUnique
      .mockResolvedValueOnce({ authorId: "author", slug: "mon-article", status: "PUBLISHED", updatedAt: readAt, coverImageUrl: null })
      .mockResolvedValueOnce({ updatedAt: new Date() });
    const result = await setKnowledgeCover({ id: "author", isStaff: false }, "k1", cover, { expectedUpdatedAt: readAt });
    expect(result).toMatchObject({ ok: true, status: "PUBLISHED" });
    const call = mocks.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ id: "k1", updatedAt: readAt });
    expect(call.data.coverImageUrl).toBe(cover);
    expect(call.data.updatedAt.getTime()).toBeGreaterThan(readAt.getTime());
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ after: { coverImageUrl: cover } }), tx);
  });

  it("refuses cover changes from other members, but allows staff", async () => {
    const item = { authorId: "author", slug: "mon-article", status: "PUBLISHED", updatedAt: readAt, coverImageUrl: cover };
    mocks.findUnique.mockResolvedValue(item);
    expect((await setKnowledgeCover({ id: "intrus", isStaff: false }, "k1", null)).ok).toBe(false);
    expect(mocks.updateMany).not.toHaveBeenCalled();
    mocks.findUnique.mockReset();
    mocks.findUnique.mockResolvedValueOnce(item).mockResolvedValueOnce({ updatedAt: new Date() });
    expect((await setKnowledgeCover({ id: "mod", isStaff: true }, "k1", null)).ok).toBe(true);
    expect(mocks.updateMany.mock.calls[0][0].data.coverImageUrl).toBeNull();
  });

  it("refuses a foreign cover before touching the database", async () => {
    const result = await setKnowledgeCover({ id: "author", isStaff: false }, "k1", "https://evil.example/x.png");
    expect(result.ok).toBe(false);
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });
});
