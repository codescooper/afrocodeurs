import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findUnique: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { apiToken: { findUnique: mocks.findUnique, updateMany: mocks.update } } }));

import {
  authenticateApiToken,
  bearerToken,
  generateApiToken,
  hashApiToken,
  sanitizeScopes,
} from "@/lib/api-token";

const user = { id: "u1", username: "codescooper", role: "ADMIN", emailVerified: new Date() };
const future = new Date(Date.now() + 86_400_000);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.update.mockResolvedValue({});
});

describe("api tokens", () => {
  it("generates prefixed high-entropy tokens and stores only the hash", () => {
    const a = generateApiToken();
    const b = generateApiToken();
    expect(a.raw).toMatch(/^afc_[A-Za-z0-9_-]{43}$/);
    expect(a.raw).not.toBe(b.raw);
    expect(a.hash).toBe(hashApiToken(a.raw));
    expect(a.hash).not.toContain(a.raw);
    expect(a.prefix).toBe(a.raw.slice(0, 10));
  });

  it("parses only well-formed bearer headers", () => {
    expect(bearerToken("Bearer afc_abc")).toBe("afc_abc");
    expect(bearerToken("bearer afc_abc")).toBe("afc_abc");
    expect(bearerToken("Bearer other_abc")).toBeNull();
    expect(bearerToken("Basic afc_abc")).toBeNull();
    expect(bearerToken(null)).toBeNull();
    expect(bearerToken(`Bearer afc_${"x".repeat(300)}`)).toBeNull();
  });

  it("never grants moderation to a plain member and always keeps read", () => {
    expect(sanitizeScopes(["write", "moderate", "admin"], "USER")).toEqual(["read", "write"]);
    expect(sanitizeScopes([], "USER")).toEqual(["read"]);
    expect(sanitizeScopes(["moderate"], "MODERATOR")).toEqual(["read", "moderate"]);
  });

  it("rejects unknown, revoked and expired tokens", async () => {
    mocks.findUnique.mockResolvedValueOnce(null);
    expect(await authenticateApiToken("afc_x")).toBeNull();
    mocks.findUnique.mockResolvedValueOnce({ id: "t", scopes: ["read"], expiresAt: future, revokedAt: new Date(), lastUsedAt: null, user });
    expect(await authenticateApiToken("afc_x")).toBeNull();
    mocks.findUnique.mockResolvedValueOnce({ id: "t", scopes: ["read"], expiresAt: new Date(Date.now() - 1000), revokedAt: null, lastUsedAt: null, user });
    expect(await authenticateApiToken("afc_x")).toBeNull();
    expect(mocks.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { tokenHash: hashApiToken("afc_x") } }));
  });

  it("re-checks scopes against the current role", async () => {
    mocks.findUnique.mockResolvedValueOnce({
      id: "t", scopes: ["read", "write", "moderate"], expiresAt: future, revokedAt: null, lastUsedAt: null,
      user: { ...user, role: "USER", emailVerified: null },
    });
    const actor = await authenticateApiToken("afc_x");
    expect(actor).toMatchObject({ tokenId: "t", userId: "u1", role: "USER", isEmailVerified: false, scopes: ["read", "write"] });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "t", OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: expect.any(Date) } }] },
      data: { lastUsedAt: expect.any(Date) },
    });
  });

  it("still authenticates when the last-use refresh fails, and logs it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.update.mockRejectedValueOnce(new Error("db down"));
    mocks.findUnique.mockResolvedValueOnce({ id: "t", scopes: ["read"], expiresAt: future, revokedAt: null, lastUsedAt: null, user });
    expect(await authenticateApiToken("afc_x")).not.toBeNull();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
