import { describe, it, expect, vi, beforeEach } from 'vitest';
const mocks = vi.hoisted(() => ({
  importFeed: vi.fn(), queryRaw: vi.fn(),
  source: { findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  update: { upsert: vi.fn(), updateMany: vi.fn() },
}));
vi.mock('@/lib/member-feed', () => ({ importMemberFeed: mocks.importFeed }));
vi.mock('@/lib/db', () => {
  const client = { $queryRaw: mocks.queryRaw, memberSource: mocks.source, memberUpdate: mocks.update };
  return { db: { ...client, $transaction: (fn: (tx: typeof client) => unknown) => fn(client) } };
});
import { itemKey, refreshSource } from '@/features/member-sources/service';
const item = { externalId: 'x', title: 'New title', url: 'https://example.org/a', summary: 'New summary', publishedAt: null };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.source.findFirst.mockResolvedValue({ id: 's', userId: 'u', url: 'https://example.org/feed', kind: 'feed' });
  mocks.importFeed.mockResolvedValue([item]);
});
describe('member source refresh', () => {
  it('refreshes unreviewed previews of this source only', async () => {
    mocks.queryRaw.mockResolvedValue([{ id: 's', lastCheckedAt: null }]);
    await refreshSource('s', 'u');
    expect(mocks.update.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u', externalId: itemKey(item.url), sourceId: 's', approvedAt: null },
      data: { title: 'New title', summary: 'New summary', publishedAt: null },
    });
    expect(mocks.source.update.mock.calls[0][0].data.lastError).toBeNull();
  });
  it('discards a snapshot older than the last applied refresh', async () => {
    mocks.queryRaw.mockResolvedValue([{ id: 's', lastCheckedAt: new Date(Date.now() + 60_000) }]);
    await refreshSource('s', 'u');
    expect(mocks.update.upsert).not.toHaveBeenCalled();
    expect(mocks.source.update).not.toHaveBeenCalled();
  });
  it('a failed refresh cannot overwrite a newer result', async () => {
    mocks.importFeed.mockRejectedValue(new Error('down'));
    await expect(refreshSource('s', 'u')).rejects.toThrow('Import impossible');
    const where = mocks.source.updateMany.mock.calls[0][0].where;
    expect(where.OR[0]).toEqual({ lastCheckedAt: null });
    expect(where.OR[1].lastCheckedAt.lt).toBeInstanceOf(Date);
  });
  it('refuses to recreate items of a removed source', async () => {
    mocks.queryRaw.mockResolvedValue([]);
    await expect(refreshSource('s', 'u')).rejects.toThrow('Import impossible');
    expect(mocks.update.upsert).not.toHaveBeenCalled();
  });
});
