import { afterEach, expect, it, vi } from "vitest";

const { validate, turnstile, pow } = vi.hoisted(() => ({
  validate: vi.fn(() => ({ success: false, error: "invalid" })),
  turnstile: vi.fn(),
  pow: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": "192.0.2.20" }) }));
vi.mock("next-auth", () => ({ AuthError: Error }));
vi.mock("bcryptjs", () => ({ default: {} }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/auth", () => ({ signIn: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/guard", () => ({ guard: vi.fn(), invalidMessage: () => "Champs invalides." }));
vi.mock("@/lib/turnstile", () => ({ verifyTurnstile: turnstile }));
vi.mock("@/lib/pow", () => ({ verifyPoW: pow }));
vi.mock("@/lib/validators", () => ({ signUpSchema: { safeParse: validate } }));

import { registerAction } from "../features/auth/actions";

afterEach(() => vi.useRealTimers());

it("shows the remaining registration wait without extending the original window", async () => {
  vi.useFakeTimers();
  const now = new Date("2026-11-29T00:00:00Z").getTime();
  vi.setSystemTime(now);
  const submit = () => registerAction(undefined, new FormData());
  for (let i = 0; i < 5; i++) {
    expect(await submit()).toEqual({ error: "Champs invalides." });
  }
  expect(await submit()).toEqual({ error: "Trop de tentatives d’inscription. Réessaie dans 60 minutes." });
  vi.setSystemTime(now + 58 * 60_000 + 30_000);
  expect(await submit()).toEqual({ error: "Trop de tentatives d’inscription. Réessaie dans 2 minutes." });
  vi.setSystemTime(now + 59 * 60_000 + 55_000);
  expect(await submit()).toEqual({ error: "Trop de tentatives d’inscription. Réessaie dans une minute." });
  expect(validate).toHaveBeenCalledTimes(5);
  expect(turnstile).not.toHaveBeenCalled();
  expect(pow).not.toHaveBeenCalled();
  vi.setSystemTime(now + 60 * 60_000);
  expect(await submit()).toEqual({ error: "Champs invalides." });
  expect(validate).toHaveBeenCalledTimes(6);
});
