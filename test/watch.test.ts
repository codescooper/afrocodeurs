import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  importFeed: vi.fn(),
  audit: vi.fn(),
  source: { findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn(), findMany: vi.fn(), update: vi.fn() },
  item: { updateMany: vi.fn(), createMany: vi.fn(), findMany: vi.fn() },
  follow: { findMany: vi.fn() },
  knowledge: { findMany: vi.fn() },
  problem: { findMany: vi.fn() },
}));

vi.mock("@/lib/member-feed", async (original) => ({
  ...(await original<typeof import("@/lib/member-feed")>()),
  importMemberFeed: mocks.importFeed,
}));
vi.mock("@/features/audit/log", () => ({ recordAudit: mocks.audit }));
vi.mock("@/lib/db", () => ({
  db: {
    watchSource: mocks.source,
    watchItem: mocks.item,
    follow: mocks.follow,
    knowledge: mocks.knowledge,
    problem: mocks.problem,
  },
}));

import { buildDigest, watchSection } from "@/features/digest/build";
import {
  addWatchSource,
  digestWatchItems,
  feedText,
  reviewWatchItem,
  syncWatchSources,
} from "@/features/watch/service";

const day = 24 * 60 * 60 * 1000;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.item.createMany.mockResolvedValue({ count: 0 });
});
afterEach(() => vi.unstubAllEnvs());

describe("watch sources", () => {
  it("only accepts a public https feed and refuses duplicates", async () => {
    expect(await addWatchSource("admin", { name: "Local", feedUrl: "http://localhost/feed" })).toMatchObject({ ok: false });
    expect(await addWatchSource("admin", { name: "X", feedUrl: "https://example.org/feed" })).toMatchObject({ ok: false });

    mocks.source.findUnique.mockResolvedValue({ id: "s1" });
    expect(await addWatchSource("admin", { name: "TechCabal", feedUrl: "https://example.org/feed" })).toEqual({
      ok: false,
      error: "Cette source est déjà dans la liste.",
    });

    mocks.source.findUnique.mockResolvedValue(null);
    mocks.source.create.mockResolvedValue({ id: "s2", name: "TechCabal" });
    expect(await addWatchSource("admin", { name: "TechCabal", feedUrl: "https://example.org/feed" })).toEqual({ ok: true });
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ entityType: "WATCH_SOURCE", entityId: "s2" }));
  });
});

describe("review", () => {
  it("requires a team-written impact sentence to approve", async () => {
    expect(await reviewWatchItem("mod", "i1", "approve", "trop court")).toMatchObject({ ok: false });
    expect(mocks.item.updateMany).not.toHaveBeenCalled();
  });

  it("only decides on an item still pending", async () => {
    mocks.item.updateMany.mockResolvedValue({ count: 0 });
    const impact = "Les paiements mobiles deviennent possibles pour les développeurs au Sénégal.";
    expect(await reviewWatchItem("mod", "i1", "approve", impact)).toEqual({ ok: false, error: "Cet article a déjà été traité." });
    expect(mocks.item.updateMany.mock.calls[0][0].where).toEqual({ id: "i1", status: "PENDING" });

    mocks.item.updateMany.mockResolvedValue({ count: 1 });
    expect(await reviewWatchItem("mod", "i1", "reject")).toEqual({ ok: true });
    expect(mocks.item.updateMany.mock.calls[1][0].data).toMatchObject({ status: "REJECTED", impact: null, reviewedById: "mod" });
  });
});

describe("sync", () => {
  it("queues recent articles without publishing and records feed errors", async () => {
    const now = new Date("2026-12-08T05:30:00Z");
    mocks.source.findMany.mockResolvedValue([
      { id: "a", feedUrl: "https://a.example/feed" },
      { id: "b", feedUrl: "https://b.example/feed" },
    ]);
    mocks.importFeed
      .mockResolvedValueOnce([
        { externalId: "new", title: "Nouveau", url: "https://a.example/1", summary: "x", publishedAt: new Date(now.getTime() - day).toISOString() },
        { externalId: "old", title: "Ancien", url: "https://a.example/2", summary: "y", publishedAt: new Date(now.getTime() - 30 * day).toISOString() },
      ])
      .mockRejectedValueOnce(new Error("down"));
    mocks.item.createMany.mockResolvedValue({ count: 1 });

    expect(await syncWatchSources(now)).toEqual({ checked: 2, added: 1, failed: 1 });
    const queued = mocks.item.createMany.mock.calls[0][0];
    expect(queued.skipDuplicates).toBe(true);
    expect(queued.data.map((d: { externalId: string }) => d.externalId)).toEqual(["new"]);
    expect(queued.data[0]).not.toHaveProperty("status");
    expect(mocks.source.update.mock.calls[1][0].data.lastError).toMatch(/Lecture du flux impossible/);
  });
});

describe("feedText", () => {
  it("decodes encoded HTML from feeds and keeps only the text", () => {
    expect(feedText('&lt;img src="x.png"&gt;Google &amp; Kaggle&#8217;s course&#x21;', 200)).toBe("Google & Kaggle’s course!");
    expect(feedText("<p>Un   <b>texte</b></p>", 5)).toBe("Un te");
    expect(feedText("&unknown; &#0;", 50)).toBe("&unknown; &#0;");
  });
});

describe("digest", () => {
  const news = [{ title: "<b>IA</b>", url: "https://a.example/1?x=1&y=2", impact: "Utile à Lagos & Dakar", source: "TechCabal" }];

  it("stays empty while the watch is disabled", async () => {
    expect(await digestWatchItems(new Date())).toEqual([]);
    expect(mocks.item.findMany).not.toHaveBeenCalled();
  });

  it("lists approved news once enabled", async () => {
    vi.stubEnv("WATCH_ENABLED", "true");
    mocks.item.findMany.mockResolvedValue([{ title: "T", url: "https://a.example/1", impact: "I", source: { name: "S" } }]);
    expect(await digestWatchItems(new Date())).toEqual([{ title: "T", url: "https://a.example/1", impact: "I", source: "S" }]);
    expect(mocks.item.findMany.mock.calls[0][0].where.status).toBe("APPROVED");
  });

  it("escapes the section and links to the original article", () => {
    const { html, lines } = watchSection(news);
    expect(html).toContain('href="https://a.example/1?x=1&amp;y=2"');
    expect(html).toContain("&lt;b&gt;IA&lt;/b&gt;");
    expect(html).toContain("Utile à Lagos &amp; Dakar");
    expect(lines.at(-1)).toContain("https://a.example/1?x=1&y=2");
    expect(watchSection([])).toEqual({ html: "", lines: [] });
  });

  it("sends a digest when only watch news are new", async () => {
    mocks.follow.findMany.mockResolvedValue([]);
    mocks.knowledge.findMany.mockResolvedValue([]);
    mocks.problem.findMany.mockResolvedValue([]);
    const user = { id: "u", email: "u@example.org", name: null };
    expect(await buildDigest(user, new Date(), [])).toBeNull();
    const digest = await buildDigest(user, new Date(), news);
    expect(digest?.html).toContain("Veille IA &amp; dev");
    expect(digest?.text).toContain("Veille IA & dev");
  });
});
