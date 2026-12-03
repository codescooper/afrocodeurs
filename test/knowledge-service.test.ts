import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  create: vi.fn(),
  updateMany: vi.fn(),
  audit: vi.fn(),
  notify: vi.fn(),
  award: vi.fn(),
}));

vi.mock("@/lib/db", () => {
  const knowledge = { findUnique: mocks.findUnique, create: mocks.create, updateMany: mocks.updateMany };
  return { db: { knowledge, $transaction: (fn: (tx: unknown) => unknown) => fn({ knowledge }) } };
});
vi.mock("@/lib/guard", () => ({ invalidMessage: (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "invalide" }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/audit/log", () => ({ recordAudit: mocks.audit }));
vi.mock("@/features/notifications/notify", () => ({ notify: mocks.notify }));
vi.mock("@/features/reputation/award", () => ({ award: mocks.award }));

import { createKnowledge, moderateKnowledge, updateOwnKnowledge } from "@/features/knowledge/service";

const readAt = new Date("2026-12-02T10:00:00Z");
const draft = {
  authorId: "author", status: "DRAFT", slug: "mon-article", updatedAt: readAt, title: "Mon article", summary: null,
  content: "Un contenu suffisamment long.", type: "ARTICLE", language: "fr", level: null, externalUrl: "https://example.com",
  provider: null, durationMinutes: null, isFree: true,
};
const submitted = { authorId: "author", title: "Mon article", slug: "mon-article", status: "SUBMITTED", updatedAt: readAt };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.updateMany.mockResolvedValue({ count: 1 });
});

describe("knowledge service", () => {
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
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.objectContaining({ metadata: { via: "mcp", tokenId: "tok" } }),
      expect.objectContaining({ knowledge: expect.anything() }),
    );
  });

  it("retries with a new slug when a concurrent create took the same one", async () => {
    mocks.findUnique.mockResolvedValue(null);
    mocks.create
      .mockRejectedValueOnce(Object.assign(new Error("unique"), { code: "P2002" }))
      .mockImplementation(({ data }) => Promise.resolve({ id: "k2", updatedAt: readAt, ...data }));
    const result = await createKnowledge("author", { title: "Mon article", content: "Un contenu suffisamment long.", type: "ARTICLE" }, { submit: false });
    expect(result.ok).toBe(true);
    expect(mocks.create).toHaveBeenCalledTimes(2);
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
    expect(call.data).toEqual({ title: "Nouveau titre", status: "SUBMITTED" });
  });

  it("clears the external link with an empty string", async () => {
    mocks.findUnique.mockResolvedValueOnce(draft).mockResolvedValueOnce({ updatedAt: new Date() });
    await updateOwnKnowledge("author", "k1", { externalUrl: "" }, { submit: false });
    expect(mocks.updateMany.mock.calls[0][0].data).toEqual({ externalUrl: null, status: "DRAFT" });
  });

  it("reports a conflict when the resource changed since it was read", async () => {
    mocks.findUnique.mockResolvedValue(draft);
    mocks.updateMany.mockResolvedValue({ count: 0 });
    const result = await updateOwnKnowledge("author", "k1", { title: "Nouveau titre" }, { submit: false });
    expect(result.ok).toBe(false);
    expect(mocks.audit).not.toHaveBeenCalled();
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

  it("keeps an applied decision successful when the notification fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.findUnique.mockResolvedValueOnce(submitted).mockResolvedValueOnce({ updatedAt: new Date() });
    mocks.notify.mockRejectedValueOnce(new Error("push down"));
    const result = await moderateKnowledge("mod", "k1", "reject");
    expect(result).toMatchObject({ ok: true, status: "REJECTED" });
    expect(mocks.audit).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
