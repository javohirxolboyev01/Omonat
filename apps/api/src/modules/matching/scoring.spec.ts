import type { MatchingWeights } from '@omonat/constants';
import { categoryScore, dateScore, distanceKm, locationScore, scoreMatch, type MatchSide } from './scoring';

const side = (over: Partial<MatchSide> = {}): MatchSide => ({
  categoryId: 'phone',
  categoryParentId: 'electronics',
  regionId: 'tashkent-city',
  districtId: 'chilonzor',
  latitude: null,
  longitude: null,
  eventDate: new Date('2026-12-01T00:00:00Z'),
  ...over,
});

const weights: MatchingWeights = { category: 0.3, text: 0.3, location: 0.25, date: 0.15 };

describe('categoryScore', () => {
  it('scores same, sibling and unrelated categories', () => {
    expect(categoryScore(side(), side())).toBe(1);
    expect(categoryScore(side(), side({ categoryId: 'laptop' }))).toBe(0.6);
    expect(categoryScore(side({ categoryId: 'electronics', categoryParentId: null }), side())).toBe(0.6);
    expect(categoryScore(side(), side({ categoryId: 'passport', categoryParentId: 'documents' }))).toBe(0);
  });
});

describe('distanceKm', () => {
  it('is ~0 for the same point and ~270 km Tashkent→Samarkand', () => {
    expect(distanceKm(41.3, 69.24, 41.3, 69.24)).toBeCloseTo(0);
    const km = distanceKm(41.2995, 69.2401, 39.6542, 66.9597);
    expect(km).toBeGreaterThan(250);
    expect(km).toBeLessThan(290);
  });
});

describe('locationScore', () => {
  it('uses coordinates when both sides have them', () => {
    const a = side({ latitude: 41.3, longitude: 69.24 });
    expect(locationScore(a, side({ latitude: 41.3, longitude: 69.24 })).score).toBe(1);
    expect(locationScore(a, side({ latitude: 41.32, longitude: 69.24 })).score).toBe(0.9); // ~2.2 km
    expect(locationScore(a, side({ latitude: 41.35, longitude: 69.24 })).score).toBe(0.7); // ~5.6 km
    expect(locationScore(a, side({ latitude: 39.65, longitude: 66.96 })).score).toBe(0); // Samarkand
  });

  it('falls back to region/district', () => {
    expect(locationScore(side(), side({ regionId: 'samarkand' }))).toEqual({ score: 0, km: null });
    expect(locationScore(side(), side())).toEqual({ score: 1, km: null });
    expect(locationScore(side(), side({ districtId: 'yunusobod' }))).toEqual({ score: 0.5, km: null });
    expect(locationScore(side({ districtId: null }), side())).toEqual({ score: 0.7, km: null });
  });
});

describe('dateScore', () => {
  const lost = new Date('2026-12-01T00:00:00Z');
  const day = (n: number) => new Date(lost.getTime() + n * 86400000);

  it('gives full score within 2 days, decays, and rejects implausible order', () => {
    expect(dateScore(lost, day(0), 30)).toEqual({ score: 1, days: 0 });
    expect(dateScore(lost, day(2), 30).score).toBe(1);
    expect(dateScore(lost, day(-2), 30).score).toBe(1);
    expect(dateScore(lost, day(16), 30).score).toBeCloseTo(0.5);
    expect(dateScore(lost, day(30), 30).score).toBe(0);
    expect(dateScore(lost, day(-3), 30)).toEqual({ score: 0, days: -3 });
  });
});

describe('scoreMatch', () => {
  it('combines components with the weights and explains why', () => {
    const result = scoreMatch({ lost: side(), found: side(), textSimilarity: 0.8 }, weights, 30);
    expect(result.score).toBeCloseTo(0.3 + 0.3 * 0.8 + 0.25 + 0.15);
    expect(result.breakdown.weights).toBe(weights);
    expect(result.breakdown.reasons.map((r) => r.key)).toEqual([
      'matching.sameCategory',
      'matching.similarDescription',
      'matching.sameDistrict',
      'matching.closeDates',
    ]);
  });

  it('clamps text similarity and stays within 0..1', () => {
    const high = scoreMatch({ lost: side(), found: side(), textSimilarity: 5 }, weights, 30);
    expect(high.breakdown.text).toBe(1);
    expect(high.score).toBeLessThanOrEqual(1);
    const none = scoreMatch(
      {
        lost: side(),
        found: side({ categoryId: 'passport', categoryParentId: 'documents', regionId: 'samarkand', eventDate: new Date('2026-11-01') }),
        textSimilarity: -1,
      },
      weights,
      30,
    );
    expect(none.score).toBe(0);
    expect(none.breakdown.reasons).toEqual([]);
  });
});
