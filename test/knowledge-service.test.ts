import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  create: vi.fn(),
  updateMany: vi.fn(),
  audit: vi.fn(),
  notify: vi.fn(),
  award: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: { knowledge: { findUnique: mocks.findUnique, create: mocks.create, updateMany: mocks.updateMany } },
}));
vi.mock("@/lib/guard", () => ({ invalidMessage: (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "invalide" }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/audit/log", () => ({ recordAudit: mocks.audit }));
vi.mock("@/features/notifications/notify", () => ({ notify: mocks.notify }));
vi.mock("@/features/reputation/award", () => ({ award: mocks.award }));

import { createKnowledge, moderateKnowledge, updateOwnKnowledge } from "@/features/knowledge/service";

const draft = {
  authorId: "author", status: "DRAFT", slug: "mon-article", title: "Mon article", summary: null,
  content: "Un contenu suffisamment long.", type: "ARTICLE", language: "fr", level: null, externalUrl: null,
  provider: null, durationMinutes: null, isFree: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.updateMany.mockResolvedValue({ count: 1 });
});

describe("knowledge service", () => {
  it("creates a draft and records the MCP origin in the audit log", async () => {
    mocks.findUnique.mockResolvedValue(null);
    mocks.create.mockImplementation(({ data }) => Promise.resolve({ id: "k1", ...data }));
    const result = await createKnowledge(
      "author",
      { title: "Mon article", content: "Un contenu suffisamment long.", type: "ARTICLE", externalUrl: "" },
      { submit: false, origin: { via: "mcp", tokenId: "tok" } },
    );
    expect(result).toMatchObject({ ok: true, status: "DRAFT" });
    expect(mocks.create.mock.calls[0][0].data).toMatchObject({ authorId: "author", status: "DRAFT" });
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ metadata: { via: "mcp", tokenId: "tok" } }));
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

  it("merges partial edits and submits under an ownership + status guard", async () => {
    mocks.findUnique.mockResolvedValue(draft);
    const result = await updateOwnKnowledge("author", "k1", { title: "Nouveau titre" }, { submit: true });
    expect(result).toMatchObject({ ok: true, status: "SUBMITTED" });
    const call = mocks.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ id: "k1", authorId: "author", status: { in: ["DRAFT", "SUBMITTED", "REJECTED"] } });
    expect(call.data).toMatchObject({ title: "Nouveau titre", content: draft.content, status: "SUBMITTED" });
  });

  it("only moderates submitted resources and rewards once", async () => {
    mocks.findUnique.mockResolvedValue({ authorId: "author", title: "Mon article", slug: "mon-article", status: "PUBLISHED" });
    mocks.updateMany.mockResolvedValue({ count: 0 });
    const result = await moderateKnowledge("mod", "k1", "publish");
    expect(result.ok).toBe(false);
    expect(mocks.updateMany.mock.calls[0][0].where).toEqual({ id: "k1", status: "SUBMITTED" });
    expect(mocks.award).not.toHaveBeenCalled();
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it("publishes a submitted resource and notifies its author", async () => {
    mocks.findUnique.mockResolvedValue({ authorId: "author", title: "Mon article", slug: "mon-article", status: "SUBMITTED" });
    const result = await moderateKnowledge("mod", "k1", "publish");
    expect(result).toMatchObject({ ok: true, status: "PUBLISHED" });
    expect(mocks.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: "author", type: "KNOWLEDGE_PUBLISHED" }));
    expect(mocks.award).toHaveBeenCalledTimes(1);
  });
});
