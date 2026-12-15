import { describe, expect, it } from 'vitest';
import { ListingType } from '@omonat/constants';
import { createListingSchema } from '@omonat/validation';
import { todayIso } from '@/shared/lib/format';

const base = {
  title: 'Black Samsung phone',
  description: 'Black Samsung A54 in a blue case, lost near the metro station.',
  categoryId: '0f8fad5b-d9cb-469f-a165-70867728950e',
  regionId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  eventDate: todayIso(),
  contactPhone: '+998901234567',
};

describe('createListingSchema reward rules', () => {
  it('allows a reward for LOST listings', () => {
    const r = createListingSchema.safeParse({ ...base, type: ListingType.LOST, rewardEnabled: true, rewardAmount: 100000 });
    expect(r.success).toBe(true);
  });

  it('rejects a reward for FOUND listings', () => {
    const r = createListingSchema.safeParse({ ...base, type: ListingType.FOUND, rewardEnabled: true });
    expect(r.success).toBe(false);
    expect(r.error?.issues).toContainEqual(
      expect.objectContaining({ path: ['rewardEnabled'], message: 'validation:rewardOnlyForLost' }),
    );
  });

  it('accepts FOUND listings without a reward', () => {
    expect(createListingSchema.safeParse({ ...base, type: ListingType.FOUND }).success).toBe(true);
  });

  it('rejects an amount without enabling the reward', () => {
    const r = createListingSchema.safeParse({ ...base, type: ListingType.FOUND, rewardAmount: 5000 });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toContain('validation:rewardAmountWithoutReward');
  });
});

describe('createListingSchema contact phone', () => {
  const issues = (contactPhone: unknown) =>
    createListingSchema.safeParse({ ...base, type: ListingType.FOUND, contactPhone }).error?.issues.map((i) => i.message) ?? [];

  it('requires a +998 number with 9 digits', () => {
    expect(issues('+998901234567')).toEqual([]);
    expect(issues(undefined)).toContain('validation:phoneUz');
    expect(issues('')).toContain('validation:phoneUz');
    expect(issues('+99890123456')).toContain('validation:phoneUz');
    expect(issues('+79001234567')).toContain('validation:phoneUz');
  });
});
