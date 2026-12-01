import { describe, it, expect, vi, beforeEach } from 'vitest';
const mocks = vi.hoisted(() => ({
  guard: vi.fn(), queryRaw: vi.fn(),
  source: { count: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
  update: { findUnique: vi.fn(), count: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  refresh: vi.fn(),
}));
vi.mock('@/lib/guard', () => ({ guard: mocks.guard }));
vi.mock('@/lib/db', () => {
  const client = { $queryRaw: mocks.queryRaw, memberSource: mocks.source, memberUpdate: mocks.update };
  return { db: { ...client, $transaction: (fn: (tx: typeof client) => unknown) => fn(client) } };
});
vi.mock('@/lib/rate-limit', () => ({ rateLimit: () => ({ ok: true }) }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: (path: string) => { throw new Error(path); } }));
vi.mock('@/features/member-sources/service', () => ({ itemKey: (s: string) => s, refreshSource: mocks.refresh }));
import { sourceAction } from '@/features/member-sources/actions';
function form(data: Record<string, string>) { const f = new FormData(); Object.entries(data).forEach(([k, v]) => f.set(k, v)); return f; }
beforeEach(() => {
  vi.clearAllMocks();
  mocks.guard.mockResolvedValue({ ok: true, user: { id: 'owner' } });
  mocks.source.count.mockResolvedValue(0);
  mocks.source.findUnique.mockResolvedValue(null);
  mocks.source.create.mockResolvedValue({ id: 'new', kind: 'feed' });
  mocks.update.findUnique.mockResolvedValue(null);
  mocks.update.count.mockResolvedValue(0);
});
describe('member source authorization', () => {
  it('requires verified auth', async () => { mocks.guard.mockResolvedValue({ ok: false, error: 'verify' }); await expect(sourceAction(form({ operation: 'publish', id: 'foreign' }))).rejects.toThrow('verify'); expect(mocks.update.updateMany).not.toHaveBeenCalled(); expect(mocks.guard).toHaveBeenCalledWith({ verified: true }); });
  it('publish scoped to owner and only from hidden state', async () => { await expect(sourceAction(form({ operation: 'publish', id: 'foreign' }))).rejects.toThrow('saved=1'); expect(mocks.update.updateMany.mock.calls[0][0].where).toEqual({ id: 'foreign', userId: 'owner', approvedAt: null }); });
  it('revoke scoped to owner under the member lock', async () => { await expect(sourceAction(form({ operation: 'remove', id: 'foreign' }))).rejects.toThrow('saved=1'); expect(mocks.queryRaw).toHaveBeenCalledTimes(1); expect(mocks.source.deleteMany).toHaveBeenCalledWith({ where: { id: 'foreign', userId: 'owner' } }); });
  it('requires source-specific consent', async () => { await expect(sourceAction(form({ operation: 'add', url: 'https://example.com/feed' }))).rejects.toThrow('consentement'); expect(mocks.source.create).not.toHaveBeenCalled(); });
  it('manual creation is never published', async () => { await expect(sourceAction(form({ operation: 'manual', url: 'https://example.com/project', title: 'Demo', summary: 'Test' }))).rejects.toThrow('saved=1'); expect(mocks.update.create.mock.calls[0][0].data.approvedAt).toBeUndefined(); });
  it('manual creation accepts a public HTTP link', async () => { await expect(sourceAction(form({ operation: 'manual', url: 'http://example.com/project', title: 'Demo', summary: 'Test' }))).rejects.toThrow('saved=1'); expect(mocks.update.create.mock.calls[0][0].data.url).toBe('http://example.com/project'); });
  it('manual creation still rejects local addresses', async () => { await expect(sourceAction(form({ operation: 'manual', url: 'http://localhost/x', title: 'Demo', summary: 'Test' }))).rejects.toThrow('error='); expect(mocks.update.create).not.toHaveBeenCalled(); });
  it('manual creation is capped per member', async () => { mocks.update.count.mockResolvedValue(100); await expect(sourceAction(form({ operation: 'manual', url: 'https://example.com/p', title: 'Demo', summary: 'Test' }))).rejects.toThrow('Limite'); expect(mocks.update.count).toHaveBeenCalledWith({ where: { userId: 'owner', sourceId: null } }); expect(mocks.update.create).not.toHaveBeenCalled(); });
  it('reconnecting an existing URL with another type updates its type', async () => {
    mocks.source.findUnique.mockResolvedValue({ id: 'existing', kind: 'feed' });
    mocks.source.update.mockResolvedValue({ id: 'existing', kind: 'github' });
    await expect(sourceAction(form({ operation: 'add', kind: 'github', consent: 'on', url: 'https://github.com/o/r' }))).rejects.toThrow('saved=1');
    expect(mocks.source.update).toHaveBeenCalledWith({ where: { id: 'existing' }, data: { kind: 'github' } });
    expect(mocks.refresh).toHaveBeenCalledWith('existing', 'owner');
  });
  it('hides rather than deletes reviewed item', async () => { await expect(sourceAction(form({ operation: 'hide', id: 'mine' }))).rejects.toThrow('saved=1'); expect(mocks.update.updateMany).toHaveBeenCalledWith({ where: { id: 'mine', userId: 'owner', approvedAt: { not: null } }, data: { approvedAt: null } }); });
});
