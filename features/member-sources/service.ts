import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { importMemberFeed } from "@/lib/member-feed";

export const itemKey = (url: string) => createHash("sha256").update(url).digest("hex");
const FAILURE = "Import impossible. Vérifiez le lien public puis réessayez.";

// lastCheckedAt stores the start time of the snapshot that was applied. A refresh
// that started before the latest applied one is stale and is discarded, whether
// it succeeds or fails, so overlapping cron/manual refreshes cannot go backwards.
export async function refreshSource(id: string, userId: string) {
  const source = await db.memberSource.findFirst({ where: { id, userId } });
  if (!source) throw new Error("Source introuvable.");
  const startedAt = new Date();
  try {
    const items = await importMemberFeed(source.url, source.kind === "github" ? "github" : "feed");
    await db.$transaction(async tx => {
      // Lock source so a concurrent revocation cannot recreate its items.
      const rows = await tx.$queryRaw<Array<{ id: string; lastCheckedAt: Date | null }>>`SELECT id, "lastCheckedAt" FROM "MemberSource" WHERE id = ${id} FOR UPDATE`;
      if (!rows.length) throw new Error("Source retirée.");
      const last = rows[0].lastCheckedAt;
      if (last && last.getTime() >= startedAt.getTime()) return;
      for (const item of items) {
        const externalId = itemKey(item.url);
        const content = { title: item.title, summary: item.summary, publishedAt: item.publishedAt ? new Date(item.publishedAt) : null };
        await tx.memberUpdate.upsert({
          where: { userId_externalId: { userId, externalId } },
          create: { userId, sourceId: id, externalId, url: item.url, ...content },
          update: {},
        });
        // Unreviewed previews follow the source; a reviewed snapshot is never overwritten.
        await tx.memberUpdate.updateMany({ where: { userId, externalId, sourceId: id, approvedAt: null }, data: content });
      }
      await tx.memberSource.update({ where: { id }, data: { lastCheckedAt: startedAt, lastError: null } });
    });
    return items.length;
  } catch {
    await db.memberSource.updateMany({
      where: { id, userId, OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: startedAt } }] },
      data: { lastCheckedAt: startedAt, lastError: FAILURE },
    });
    throw new Error(FAILURE);
  }
}
