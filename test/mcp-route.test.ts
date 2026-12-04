import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  createKnowledge: vi.fn(),
  updateOwnKnowledge: vi.fn(),
  moderateKnowledge: vi.fn(),
  setKnowledgeCover: vi.fn(),
  rateLimit: vi.fn(),
  knowledgeFindMany: vi.fn(),
  knowledgeFindFirst: vi.fn(),
  notificationFindMany: vi.fn(),
  globalSearch: vi.fn(),
  getSiteOverview: vi.fn(),
}));

vi.mock("@/lib/api-token", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-token")>()),
  authenticateApiToken: mocks.authenticate,
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: mocks.rateLimit }));
vi.mock("@/lib/db", () => ({
  db: {
    knowledge: { findMany: mocks.knowledgeFindMany, findFirst: mocks.knowledgeFindFirst },
    notification: { findMany: mocks.notificationFindMany },
  },
}));
vi.mock("@/features/search/search", () => ({ globalSearch: mocks.globalSearch }));
vi.mock("@/features/admin/overview", () => ({ getSiteOverview: mocks.getSiteOverview }));
vi.mock("@/features/knowledge/service", () => ({
  createKnowledge: mocks.createKnowledge,
  updateOwnKnowledge: mocks.updateOwnKnowledge,
  moderateKnowledge: mocks.moderateKnowledge,
  setKnowledgeCover: mocks.setKnowledgeCover,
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
  mocks.knowledgeFindFirst.mockResolvedValue(null);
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
      { submit: false, origin: { via: "mcp", tokenId: "tok" }, dedupeWindowMs: 600_000 },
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
    const result = await call("moderate_article", { id: "k1", decision: "publish", updatedAt: "2026-12-02T10:00:00.000Z" });
    expect(result.isError).toBe(true);
    expect(mocks.moderateKnowledge).not.toHaveBeenCalled();
    const list = await call("list_submitted_articles", {});
    expect(list.isError).toBe(true);
    expect(mocks.knowledgeFindMany).not.toHaveBeenCalled();
  });

  it("lets an admin with the moderate scope publish", async () => {
    mocks.authenticate.mockResolvedValue(actor({ role: "ADMIN", scopes: ["read", "write", "moderate"] }));
    const result = await call("moderate_article", { id: "k1", decision: "publish", updatedAt: "2026-12-02T10:00:00.000Z" });
    expect(result.isError).toBeFalsy();
    expect(mocks.moderateKnowledge).toHaveBeenCalledWith("u1", "k1", "publish", {
      origin: { via: "mcp", tokenId: "tok" },
      expectedUpdatedAt: new Date("2026-12-02T10:00:00.000Z"),
    });
  });

  it("requires the reviewed version to moderate", async () => {
    mocks.authenticate.mockResolvedValue(actor({ role: "ADMIN", scopes: ["read", "write", "moderate"] }));
    const result = await call("moderate_article", { id: "k1", decision: "publish" });
    expect(result.isError).toBe(true);
    expect(mocks.moderateKnowledge).not.toHaveBeenCalled();
  });

  it("rejects oversized bodies even without a Content-Length header", async () => {
    const big = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { pad: "x".repeat(300 * 1024) } });
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(big));
        controller.close();
      },
    });
    const req = new Request("https://afrocodeurs.org/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: "Bearer afc_test" },
      body: stream,
      duplex: "half",
    } as RequestInit);
    expect(req.headers.get("content-length")).toBeNull();
    expect((await POST(req)).status).toBe(413);
  });

  it("throttles clients before looking up tokens", async () => {
    mocks.rateLimit.mockImplementation((key: string) =>
      key.startsWith("mcp-client:") ? { ok: false, remaining: 0, retryAfterSec: 5 } : { ok: true, remaining: 1, retryAfterSec: 0 },
    );
    const res = await POST(rpc("tools/list", {}, { authorization: "Bearer afc_bad" }));
    expect(res.status).toBe(429);
    expect(mocks.authenticate).not.toHaveBeenCalled();
  });

  it("passes the token owner to search for block filtering", async () => {
    mocks.globalSearch.mockResolvedValue({ knowledge: [], total: 0 });
    await call("search", { query: "flutter" });
    expect(mocks.globalSearch).toHaveBeenCalledWith("flutter", { userId: "u1" });
  });

  it("ignores unsafe notification links instead of failing the list", async () => {
    mocks.notificationFindMany.mockResolvedValue([
      { title: "a", body: "b", link: "//evil.example/x", read: false, createdAt: new Date() },
      { title: "c", body: "d", link: "/knowledge/ok", read: false, createdAt: new Date() },
    ]);
    const result = await call("list_my_notifications", {});
    expect(result.isError).toBeFalsy();
    const items = JSON.parse(result.content[0]!.text);
    expect(items[0].link).toBeNull();
    expect(items[1].link).toBe("https://afrocodeurs.org/knowledge/ok");
  });

  it("asks the service to deduplicate identical retries", async () => {
    await call("create_article", { title: "Mon premier article", content: "Un contenu suffisamment long." });
    expect(mocks.createKnowledge.mock.calls[0][2]).toMatchObject({ dedupeWindowMs: 600_000 });
  });

  it("accepts an uppercase HTTPS scheme", async () => {
    const result = await call("create_article", { title: "Mon premier article", content: "Un contenu suffisamment long.", externalUrl: "HTTPS://example.com/a" });
    expect(result.isError).toBeFalsy();
  });

  it("requires the version read before editing", async () => {
    mocks.updateOwnKnowledge.mockResolvedValue({ ok: true, id: "k1", slug: "mon-article", status: "DRAFT", updatedAt: new Date() });
    const missing = await POST(rpc("tools/call", { name: "update_my_article", arguments: { id: "k1", title: "Nouveau titre" } }));
    const body = await missing.json();
    expect(body.result?.isError ?? Boolean(body.error)).toBe(true);
    expect(mocks.updateOwnKnowledge).not.toHaveBeenCalled();
    const result = await call("update_my_article", { id: "k1", title: "Nouveau titre", updatedAt: "2026-12-02T10:00:00.000Z" });
    expect(result.isError).toBeFalsy();
    expect(mocks.updateOwnKnowledge.mock.calls[0][3]).toMatchObject({ expectedUpdatedAt: new Date("2026-12-02T10:00:00.000Z") });
  });

  it("refuses non-https external links", async () => {
    const res = await POST(rpc("tools/call", { name: "create_article", arguments: { title: "Mon premier article", content: "Un contenu suffisamment long.", externalUrl: "http://example.com" } }));
    const body = await res.json();
    expect(body.result?.isError ?? Boolean(body.error)).toBe(true);
    expect(mocks.createKnowledge).not.toHaveBeenCalled();
  });

  it("passes the cover to the service and lets staff change any cover only with the moderate scope", async () => {
    const cover = "https://afrocodeurs.org/uploads/2026/12/0f8fad5b-d9cb-469f-a165-70867728950e.webp";
    await call("create_article", { title: "Mon premier article", content: "Un contenu suffisamment long.", coverImageUrl: cover });
    expect(mocks.createKnowledge.mock.calls[0][1]).toMatchObject({ coverImageUrl: cover });

    mocks.setKnowledgeCover.mockResolvedValue({ ok: true, id: "k1", slug: "mon-article", status: "PUBLISHED", updatedAt: new Date() });
    mocks.authenticate.mockResolvedValue(actor({ role: "ADMIN", scopes: ["read", "write"] }));
    await call("set_article_cover", { id: "k1", updatedAt: "2026-12-02T10:00:00.000Z", coverImageUrl: cover });
    expect(mocks.setKnowledgeCover.mock.calls[0][0]).toEqual({ id: "u1", isStaff: false });
    mocks.authenticate.mockResolvedValue(actor({ role: "ADMIN", scopes: ["read", "write", "moderate"] }));
    await call("set_article_cover", { id: "k1", updatedAt: "2026-12-02T10:00:00.000Z", coverImageUrl: "" });
    expect(mocks.setKnowledgeCover.mock.calls[1].slice(0, 3)).toEqual([{ id: "u1", isStaff: true }, "k1", null]);
  });

  it("caps write calls per member", async () => {
    mocks.rateLimit.mockImplementation((key: string) =>
      key.startsWith("mcp-write:") ? { ok: false, remaining: 0, retryAfterSec: 60 } : { ok: true, remaining: 1, retryAfterSec: 0 },
    );
    const result = await call("create_article", { title: "Mon premier article", content: "Un contenu suffisamment long." });
    expect(result.isError).toBe(true);
    expect(mocks.createKnowledge).not.toHaveBeenCalled();
  });
  it("gives the site overview only to admins with the moderate scope", async () => {
    mocks.getSiteOverview.mockResolvedValue({
      generatedAt: "2026-12-03T10:00:00.000Z",
      members: { total: 3 },
      resources: { byStatus: {}, published7Days: 0, mostViewed: [{ title: "Guide", views: 9, path: "/knowledge/guide" }] },
    });

    mocks.authenticate.mockResolvedValue(actor({ role: "MODERATOR", scopes: ["read", "write", "moderate"] }));
    expect((await call("site_overview", {})).isError).toBe(true);
    mocks.authenticate.mockResolvedValue(actor({ role: "ADMIN", scopes: ["read", "write"] }));
    expect((await call("site_overview", {})).isError).toBe(true);
    expect(mocks.getSiteOverview).not.toHaveBeenCalled();

    mocks.authenticate.mockResolvedValue(actor({ role: "ADMIN", scopes: ["read", "moderate"] }));
    const result = await call("site_overview", {});
    expect(result.isError).toBeFalsy();
    const data = JSON.parse(result.content[0]!.text);
    expect(data.members.total).toBe(3);
    expect(data.resources.mostViewed[0]).toEqual({ title: "Guide", views: 9, url: expect.stringMatching(/\/knowledge\/guide$/) });
    expect(mocks.rateLimit).not.toHaveBeenCalledWith(expect.stringMatching(/^mcp-write:/), expect.anything(), expect.anything());
  });
});
