import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { verifyTurnstile } from "@/lib/turnstile";

describe("verifyTurnstile", () => {
  const fetchMock = vi.fn();
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

  beforeEach(() => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    warn.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("refuse un jeton absent même si la preuve de travail est réussie", async () => {
    expect(await verifyTurnstile(null)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith("[turnstile]", { reason: "missing-token" });
  });

  it("accepte une vérification Cloudflare réussie", async () => {
    fetchMock.mockResolvedValue(Response.json({ success: true }));
    expect(await verifyTurnstile("test-token", "127.0.0.1")).toBe(true);
    const options = fetchMock.mock.calls[0][1];
    expect(JSON.parse(options.body)).toEqual({
      secret: "test-secret", response: "test-token", remoteip: "127.0.0.1",
    });
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it.each(["timeout-or-duplicate", "invalid-input-secret", "invalid-input-response"])(
    "journalise %s sans exposer le jeton ou la clé", async (code) => {
      fetchMock.mockResolvedValue(Response.json({ success: false, "error-codes": [code] }));
      expect(await verifyTurnstile("test-token")).toBe(false);
      expect(warn).toHaveBeenCalledWith("[turnstile]", {
        reason: "verification-rejected", codes: [code],
      });
      expect(JSON.stringify(warn.mock.calls)).not.toContain("test-secret");
      expect(JSON.stringify(warn.mock.calls)).not.toContain("test-token");
    },
  );

  it("refuse une erreur HTTP même si le corps prétend réussir", async () => {
    fetchMock.mockResolvedValue(Response.json({ success: true }, { status: 503 }));
    expect(await verifyTurnstile("test-token")).toBe(false);
  });

  it("refuse une panne réseau sans faire planter l'action", async () => {
    fetchMock.mockRejectedValue(new Error("network"));
    expect(await verifyTurnstile("test-token")).toBe(false);
    expect(warn).toHaveBeenCalledWith("[turnstile]", { reason: "network-or-timeout" });
  });

  it("conserve le mode sans CAPTCHA lorsque non configuré", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    expect(await verifyTurnstile(null)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
