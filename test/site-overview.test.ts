import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: { model: string; method: string; args: unknown }[] = [];
const results: Record<string, unknown> = {};

function model(name: string) {
  return new Proxy({}, {
    get: (_target, method: string) => async (args: unknown) => {
      calls.push({ model: name, method, args });
      const key = `${name}.${method}`;
      return key in results ? results[key] : method === "count" ? 0 : [];
    },
  });
}

vi.mock("@/lib/db", () => ({
  db: new Proxy({}, { get: (_target, name: string) => model(name) }),
}));

import { ageInDays, getSiteOverview } from "@/features/admin/overview";

const now = new Date("2026-12-03T12:00:00.000Z");

beforeEach(() => {
  calls.length = 0;
  for (const key of Object.keys(results)) delete results[key];
});

describe("site overview", () => {
  it("computes waiting time in whole days", () => {
    expect(ageInDays(new Date("2026-12-03T01:00:00.000Z"), now)).toBe(0);
    expect(ageInDays(new Date("2026-11-28T11:00:00.000Z"), now)).toBe(5);
    expect(ageInDays(new Date("2026-12-04T00:00:00.000Z"), now)).toBe(0);
  });

  it("summarises queues with their age and statuses by count", async () => {
    results["knowledge.groupBy"] = [{ status: "PUBLISHED", _count: { _all: 12 } }, { status: "SUBMITTED", _count: { _all: 2 } }];
    results["knowledge.findMany"] = [{ title: "Mon article", updatedAt: new Date("2026-11-30T12:00:00.000Z"), author: { username: "ama" } }];
    results["user.count"] = 42;

    const overview = await getSiteOverview(now);

    expect(overview.members.total).toBe(42);
    expect(overview.resources.byStatus).toEqual({ PUBLISHED: 12, SUBMITTED: 2 });
    expect(overview.toReview.articles[0]).toEqual({ title: "Mon article", author: "ama", waitingDays: 3 });
    expect(overview.generatedAt).toBe(now.toISOString());
  });

  it("never selects e-mails, report details or audit payloads", async () => {
    await getSiteOverview(now);
    const serialized = JSON.stringify(calls.map((c) => c.args));
    for (const field of ["\"email\"", "\"details\"", "\"before\"", "\"after\"", "\"metadata\"", "\"tokenHash\""]) {
      expect(serialized).not.toContain(field);
    }
    for (const c of calls.filter((c) => c.method === "findMany")) {
      expect((c.args as { select?: unknown }).select).toBeDefined();
    }
  });
});
