import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  importFeed: vi.fn(),
  audit: vi.fn(),
  source: { findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn(), findMany: vi.fn(), update: vi.fn(), count: vi.fn() },
  item: { updateMany: vi.fn(), createMany: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
  follow: { findMany: vi.fn() },
  knowledge: { findMany: vi.fn() },
  problem: { findMany: vi.fn() },
}));

vi.mock("@/lib/member-feed", async (original) => ({
  ...(await original<typeof import("@/lib/member-feed")>()),
  importMemberFeed: mocks.importFeed,
}));
vi.mock("@/features/audit/log", () => ({ recordAudit: mocks.audit }));
vi.mock("@/lib/db", () => {
  const client = {
    watchSource: mocks.source,
    watchItem: mocks.item,
    follow: mocks.follow,
    knowledge: mocks.knowledge,
    problem: mocks.problem,
  };
  return { db: { ...client, $transaction: (fn: (tx: typeof client) => unknown) => fn(client) } };
});

import { buildDigest, watchSection } from "@/features/digest/build";
import {
  WATCH_MAX_ACTIVE_SOURCES,
  addWatchSource,
  digestWatchItems,
  feedText,
  isFresh,
  markWatchItemsDigested,
  reviewWatchItem,
  setWatchSourceActive,
  syncWatchSources,
} from "@/features/watch/service";

const day = 24 * 60 * 60 * 1000;
const now = new Date("2026-12-08T05:30:00Z");
const ago = (days: number) => new Date(now.getTime() - days * day);
const impact = "Les paiements mobiles deviennent possibles pour les développeurs au Sénégal.";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.item.createMany.mockResolvedValue({ count: 0 });
  mocks.source.count.mockResolvedValue(0);
});
afterEach(() => vi.unstubAllEnvs());

describe("watch sources", () => {
  it("refuses private or local feeds even with a valid name", async () => {
    for (const feedUrl of ["https://localhost/feed", "https://10.0.0.1/feed", "https://192.168.1.10/rss", "http://example.org/feed"]) {
      expect(await addWatchSource("admin", { name: "TechCabal", feedUrl })).toEqual({
        ok: false,
        error: "Adresse invalide : un lien https public vers un flux RSS ou Atom est attendu.",
      });
    }
    expect(mocks.source.create).not.toHaveBeenCalled();
  });

  it("refuses duplicates and records the creation with its audit in one transaction", async () => {
    mocks.source.findUnique.mockResolvedValue({ id: "s1" });
    expect(await addWatchSource("admin", { name: "TechCabal", feedUrl: "https://example.org/feed" })).toEqual({
      ok: false,
      error: "Cette source est déjà dans la liste.",
    });

    mocks.source.findUnique.mockResolvedValue(null);
    mocks.source.create.mockResolvedValue({ id: "s2", name: "TechCabal" });
    expect(await addWatchSource("admin", { name: "TechCabal", feedUrl: "https://example.org/feed" })).toEqual({ ok: true });
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.objectContaining({ entityType: "WATCH_SOURCE", entityId: "s2" }),
      expect.objectContaining({ watchSource: mocks.source }),
    );
  });

  it("caps active sources so each one is read every day", async () => {
    mocks.source.count.mockResolvedValue(WATCH_MAX_ACTIVE_SOURCES);
    mocks.source.findUnique.mockResolvedValue(null);
    expect(await addWatchSource("admin", { name: "TechCabal", feedUrl: "https://example.org/feed" })).toMatchObject({ ok: false });
    expect(await setWatchSourceActive("admin", "s1", true)).toMatchObject({ ok: false });
    mocks.source.updateMany.mockResolvedValue({ count: 1 });
    expect(await setWatchSourceActive("admin", "s1", false)).toEqual({ ok: true });
  });
});

describe("review", () => {
  it("requires a team-written impact sentence to approve", async () => {
    expect(await reviewWatchItem("mod", "i1", "approve", "trop court", now)).toMatchObject({ ok: false });
    expect(mocks.item.updateMany).not.toHaveBeenCalled();
  });

  it("refuses to approve an article that is too old or undated", async () => {
    for (const publishedAt of [ago(15), null]) {
      mocks.item.findUnique.mockResolvedValue({ publishedAt });
      expect(await reviewWatchItem("mod", "i1", "approve", impact, now)).toMatchObject({ ok: false });
    }
    expect(mocks.item.updateMany).not.toHaveBeenCalled();
  });

  it("only decides on an item still pending, with its audit in the same transaction", async () => {
    mocks.item.findUnique.mockResolvedValue({ publishedAt: ago(2) });
    mocks.item.updateMany.mockResolvedValue({ count: 0 });
    expect(await reviewWatchItem("mod", "i1", "approve", impact, now)).toEqual({ ok: false, error: "Cet article a déjà été traité." });
    expect(mocks.item.updateMany.mock.calls[0][0].where).toEqual({ id: "i1", status: "PENDING" });
    expect(mocks.audit).not.toHaveBeenCalled();

    mocks.item.updateMany.mockResolvedValue({ count: 1 });
    expect(await reviewWatchItem("mod", "i1", "reject", undefined, now)).toEqual({ ok: true });
    expect(mocks.item.updateMany.mock.calls[1][0].data).toMatchObject({ status: "REJECTED", impact: null, reviewedById: "mod" });
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ entityType: "WATCH_ITEM" }), expect.anything());
  });
});

describe("sync", () => {
  it("queues only dated, recent articles without publishing and records feed errors", async () => {
    mocks.source.findMany.mockResolvedValue([
      { id: "a", feedUrl: "https://a.example/feed" },
      { id: "b", feedUrl: "https://b.example/feed" },
    ]);
    const entry = (externalId: string, publishedAt: string | null) => ({
      externalId,
      title: externalId,
      url: `https://a.example/${externalId}`,
      summary: "x",
      publishedAt,
    });
    mocks.importFeed.mockImplementation(async (url: string) => {
      if (url.startsWith("https://b.")) throw new Error("down");
      return [
        entry("new", ago(1).toISOString()),
        entry("old", ago(30).toISOString()),
        entry("undated", null),
        entry("future", new Date(now.getTime() + 3 * day).toISOString()),
      ];
    });
    mocks.item.createMany.mockResolvedValue({ count: 1 });

    expect(await syncWatchSources(now)).toEqual({ checked: 2, added: 1, failed: 1 });
    expect(mocks.source.findMany.mock.calls[0][0].take).toBe(WATCH_MAX_ACTIVE_SOURCES);
    const queued = mocks.item.createMany.mock.calls[0][0];
    expect(queued.skipDuplicates).toBe(true);
    expect(queued.data.map((d: { externalId: string }) => d.externalId)).toEqual(["new"]);
    expect(queued.data[0]).not.toHaveProperty("status");
    const failure = mocks.source.update.mock.calls.find(([args]) => args.where.id === "b")![0];
    expect(failure.data.lastError).toMatch(/Lecture du flux impossible/);
  });

  it("isFresh accepts a small clock skew only", () => {
    expect(isFresh(new Date(now.getTime() + 30 * 60 * 1000), now)).toBe(true);
    expect(isFresh(new Date(now.getTime() + 2 * day), now)).toBe(false);
    expect(isFresh(ago(14), now)).toBe(true);
    expect(isFresh(new Date(Number.NaN), now)).toBe(false);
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
  const news = [{ id: "n1", title: "<b>IA</b>", url: "https://a.example/1?x=1&y=2", impact: "Utile à Lagos & Dakar", source: "TechCabal" }];

  it("stays empty while the watch is disabled", async () => {
    expect(await digestWatchItems(now)).toEqual([]);
    expect(mocks.item.findMany).not.toHaveBeenCalled();
  });

  it("takes approved news never sent and still recent, whatever the approval date", async () => {
    vi.stubEnv("WATCH_ENABLED", "true");
    mocks.item.findMany.mockResolvedValue([{ id: "i", title: "T", url: "https://a.example/1", impact: "I", source: { name: "S" } }]);
    expect(await digestWatchItems(now)).toEqual([{ id: "i", title: "T", url: "https://a.example/1", impact: "I", source: "S" }]);
    const where = mocks.item.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ status: "APPROVED", digestedAt: null });
    expect(where.publishedAt.gte).toEqual(ago(14));
    expect(where).not.toHaveProperty("reviewedAt");
  });

  it("marks sent news so they never go out twice", async () => {
    await markWatchItemsDigested([], now);
    expect(mocks.item.updateMany).not.toHaveBeenCalled();
    await markWatchItemsDigested(["n1"], now);
    expect(mocks.item.updateMany).toHaveBeenCalledWith({ where: { id: { in: ["n1"] }, digestedAt: null }, data: { digestedAt: now } });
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
