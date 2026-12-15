import { ErrorCode, ListingStatus } from '@omonat/constants';
import { AppException } from '../../common/exceptions/app.exception';
import type { Tx } from '../../database/prisma/prisma.service';
import { ListingStateService } from './listing-state.service';

function makeTx(updatedCount = 1) {
  const tx = {
    listing: {
      updateMany: jest.fn().mockResolvedValue({ count: updatedCount }),
      findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'l1', status: 'UPDATED' }),
    },
    listingStatusHistory: { create: jest.fn().mockResolvedValue({}) },
  };
  return { tx, asTx: tx as unknown as Tx };
}

describe('ListingStateService.transition', () => {
  const service = new ListingStateService();
  const listing = (status: ListingStatus) => ({ id: 'l1', status });

  it('applies an allowed transition with an optimistic status guard and records history', async () => {
    const { tx, asTx } = makeTx();
    await service.transition(asTx, listing(ListingStatus.ACTIVE), ListingStatus.RESOLVED, {
      actor: 'OWNER',
      actorId: 'u1',
      reason: 'found it',
    });
    const call = tx.listing.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ id: 'l1', status: ListingStatus.ACTIVE });
    expect(call.data.status).toBe(ListingStatus.RESOLVED);
    expect(call.data.resolvedAt).toBeInstanceOf(Date);
    expect(tx.listingStatusHistory.create).toHaveBeenCalledWith({
      data: { listingId: 'l1', fromStatus: 'ACTIVE', toStatus: 'RESOLVED', actorId: 'u1', reason: 'found it' },
    });
    expect(tx.listing.findUniqueOrThrow).toHaveBeenCalledWith({ where: { id: 'l1' } });
  });

  it('sets publication and expiry dates when a listing becomes ACTIVE', async () => {
    const { tx, asTx } = makeTx();
    const before = Date.now();
    await service.transition(asTx, listing(ListingStatus.PENDING_MODERATION), ListingStatus.ACTIVE, {
      actor: 'MODERATOR',
      actorId: 'm1',
      durationDays: 10,
    });
    const data = tx.listing.updateMany.mock.calls[0][0].data;
    expect(data.publishedAt).toBeInstanceOf(Date);
    expect(data.expiryWarnedAt).toBeNull();
    const days = ((data.expiresAt as Date).getTime() - before) / 86400000;
    expect(days).toBeGreaterThanOrEqual(9.99);
    expect(days).toBeLessThan(10.01);
  });

  it('keeps an existing publishedAt on renewal', async () => {
    const { tx, asTx } = makeTx();
    const publishedAt = new Date('2026-01-01T00:00:00Z');
    await service.transition(asTx, listing(ListingStatus.EXPIRED), ListingStatus.ACTIVE, {
      actor: 'OWNER',
      actorId: 'u1',
      data: { publishedAt },
    });
    expect(tx.listing.updateMany.mock.calls[0][0].data.publishedAt).toBe(publishedAt);
  });

  it.each([
    [ListingStatus.PENDING_PAYMENT, ListingStatus.ACTIVE, 'OWNER'], // owners can never confirm payment
    [ListingStatus.PENDING_MODERATION, ListingStatus.ACTIVE, 'OWNER'], // owners can never self-approve
    [ListingStatus.RESOLVED, ListingStatus.ACTIVE, 'OWNER'],
    [ListingStatus.ARCHIVED, ListingStatus.ACTIVE, 'SYSTEM'],
  ] as const)('rejects %s → %s by %s without touching the database', async (from, to, actor) => {
    const { tx, asTx } = makeTx();
    await expect(service.transition(asTx, listing(from), to, { actor, actorId: null })).rejects.toMatchObject({
      code: ErrorCode.LISTING_INVALID_TRANSITION,
    });
    expect(tx.listing.updateMany).not.toHaveBeenCalled();
    expect(tx.listingStatusHistory.create).not.toHaveBeenCalled();
  });

  it('fails with 409 when the listing changed concurrently', async () => {
    const { tx, asTx } = makeTx(0);
    const promise = service.transition(asTx, listing(ListingStatus.ACTIVE), ListingStatus.ARCHIVED, { actor: 'OWNER', actorId: 'u1' });
    await expect(promise).rejects.toBeInstanceOf(AppException);
    await expect(promise).rejects.toMatchObject({ status: 409 });
    expect(tx.listingStatusHistory.create).not.toHaveBeenCalled();
  });
});
