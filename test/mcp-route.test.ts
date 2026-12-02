import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  createKnowledge: vi.fn(),
  updateOwnKnowledge: vi.fn(),
  moderateKnowledge: vi.fn(),
  rateLimit: vi.fn(),
  knowledgeFindMany: vi.fn(),
}));

vi.mock("@/lib/api-token", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-token")>()),
  authenticateApiToken: mocks.authenticate,
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: mocks.rateLimit }));
vi.mock("@/lib/db", () => ({ db: { knowledge: { findMany: mocks.knowledgeFindMany } } }));
vi.mock("@/features/search/search", () => ({ globalSearch: vi.fn() }));
vi.mock("@/features/knowledge/service", () => ({
  createKnowledge: mocks.createKnowledge,
  updateOwnKnowledge: mocks.updateOwnKnowledge,
  moderateKnowledge: mocks.moderateKnowledge,
}));

import { POST, GET } from "@/app/api/mcp/route";

const actor = (overrides: Record<string, unknown> = {}) => ({
  tokenId: "tok",
  userId: "u1",
  username: "codescooper",
  role: "USER",
  isEmailVerified: true,
  scopes: ["read", "write"],
  ...overrides,
});

let nextId = 1;
function rpc(method: string, params: unknown, headers: Record<string, string> = {}) {
  return new Request("https://afrocodeurs.org/api/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      authorization: "Bearer afc_test",
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
  });
}

async function call(name: string, args: Record<string, unknown>) {
  const res = await POST(rpc("tools/call", { name, arguments: args }));
  expect(res.status).toBe(200);
  const body = await res.json();
  return body.result as { isError?: boolean; content: { text: string }[] };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rateLimit.mockReturnValue({ ok: true, remaining: 10, retryAfterSec: 0 });
  mocks.authenticate.mockResolvedValue(actor());
  mocks.createKnowledge.mockResolvedValue({ ok: true, id: "k1", slug: "mon-article", status: "DRAFT" });
  mocks.moderateKnowledge.mockResolvedValue({ ok: true, id: "k1", slug: "mon-article", status: "PUBLISHED" });
});

describe("MCP endpoint", () => {
  it("rejects requests without a valid token", async () => {
    mocks.authenticate.mockResolvedValue(null);
    const res = await POST(rpc("tools/list", {}, { authorization: "Bearer afc_bad" }));
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain("Bearer");
    const missing = await POST(rpc("tools/list", {}, { authorization: "" }));
    expect(missing.status).toBe(401);
  });

  it("rejects browser requests from another origin", async () => {
    const res = await POST(rpc("tools/list", {}, { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
    expect(mocks.authenticate).not.toHaveBeenCalled();
  });

  it("applies a per-token request quota", async () => {
    mocks.rateLimit.mockReturnValue({ ok: false, remaining: 0, retryAfterSec: 30 });
    const res = await POST(rpc("tools/list", {}));
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("30");
  });

  it("only accepts POST", async () => {
    expect((await GET()).status).toBe(405);
  });

  it("initializes and lists the AfroCodeurs tools", async () => {
    const init = await POST(rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "test", version: "1" },
    }));
    expect(init.status).toBe(200);
    expect((await init.json()).result.serverInfo.name).toBe("afrocodeurs");

    const res = await POST(rpc("tools/list", {}));
    const names = (await res.json()).result.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual(expect.arrayContaining(["search", "get_article", "create_article", "moderate_article"]));
  });

  it("creates a draft in the member's name, traced as MCP", async () => {
    const result = await call("create_article", { title: "Mon premier article", content: "Un contenu suffisamment long." });
    expect(result.isError).toBeFalsy();
    expect(mocks.createKnowledge).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ title: "Mon premier article", type: "ARTICLE" }),
      { submit: false, origin: { via: "mcp", tokenId: "tok" } },
    );
    expect(result.content[0]!.text).toContain("https://afrocodeurs.org/knowledge/mon-article");
  });

  it("refuses writing with a read-only token", async () => {
    mocks.authenticate.mockResolvedValue(actor({ scopes: ["read"] }));
    const result = await call("create_article", { title: "Mon premier article", content: "Un contenu suffisamment long." });
    expect(result.isError).toBe(true);
    expect(mocks.createKnowledge).not.toHaveBeenCalled();
  });

  it("refuses writing until the e-mail is verified", async () => {
    mocks.authenticate.mockResolvedValue(actor({ isEmailVerified: false }));
    const result = await call("create_article", { title: "Mon premier article", content: "Un contenu suffisamment long." });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain("e-mail");
    expect(mocks.createKnowledge).not.toHaveBeenCalled();
  });

  it("refuses moderation to members, even with a forged scope", async () => {
    mocks.authenticate.mockResolvedValue(actor({ scopes: ["read", "write", "moderate"] }));
    const result = await call("moderate_article", { id: "k1", decision: "publish" });
    expect(result.isError).toBe(true);
    expect(mocks.moderateKnowledge).not.toHaveBeenCalled();
    const list = await call("list_submitted_articles", {});
    expect(list.isError).toBe(true);
    expect(mocks.knowledgeFindMany).not.toHaveBeenCalled();
  });

  it("lets an admin with the moderate scope publish", async () => {
    mocks.authenticate.mockResolvedValue(actor({ role: "ADMIN", scopes: ["read", "write", "moderate"] }));
    const result = await call("moderate_article", { id: "k1", decision: "publish" });
    expect(result.isError).toBeFalsy();
    expect(mocks.moderateKnowledge).toHaveBeenCalledWith("u1", "k1", "publish", { origin: { via: "mcp", tokenId: "tok" } });
  });

  it("caps write calls per member", async () => {
    mocks.rateLimit.mockImplementation((key: string) =>
      key.startsWith("mcp-write:") ? { ok: false, remaining: 0, retryAfterSec: 60 } : { ok: true, remaining: 1, retryAfterSec: 0 },
    );
    const result = await call("create_article", { title: "Mon premier article", content: "Un contenu suffisamment long." });
    expect(result.isError).toBe(true);
    expect(mocks.createKnowledge).not.toHaveBeenCalled();
  });
});
