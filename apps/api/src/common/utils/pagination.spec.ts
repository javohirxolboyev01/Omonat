import { addDays, daysBetween, formatDateOnly, parseDateOnly } from './dates';
import { paginated, toSkipTake } from './pagination';

describe('pagination', () => {
  it('converts page/pageSize to skip/take', () => {
    expect(toSkipTake({ page: 1, pageSize: 20 })).toEqual({ skip: 0, take: 20 });
    expect(toSkipTake({ page: 3, pageSize: 10 })).toEqual({ skip: 20, take: 10 });
  });

  it('computes hasMore', () => {
    expect(paginated([1, 2], 5, { page: 1, pageSize: 2 }).hasMore).toBe(true);
    expect(paginated([5], 5, { page: 3, pageSize: 2 }).hasMore).toBe(false);
    expect(paginated([1, 2], 4, { page: 2, pageSize: 2 })).toEqual({ items: [1, 2], total: 4, page: 2, pageSize: 2, hasMore: false });
  });
});

describe('dates', () => {
  it('round-trips date-only strings in UTC', () => {
    const d = parseDateOnly('2026-03-21');
    expect(d.toISOString()).toBe('2026-03-21T00:00:00.000Z');
    expect(formatDateOnly(d)).toBe('2026-03-21');
  });

  it('adds days and measures the gap', () => {
    const a = parseDateOnly('2026-12-30');
    const b = addDays(a, 5);
    expect(formatDateOnly(b)).toBe('2027-01-04');
    expect(daysBetween(a, b)).toBe(5);
    expect(daysBetween(b, a)).toBe(-5);
  });
});
