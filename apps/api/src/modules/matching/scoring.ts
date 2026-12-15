import type { MatchingWeights } from '@omonat/constants';
import type { MatchScoreBreakdown } from '@omonat/shared-types';

/**
 * Explainable match scoring between a LOST and a FOUND listing.
 *
 *   total = w.category·category + w.text·text + w.location·location + w.date·date      (each 0..1)
 *
 * Weights and thresholds are admin settings (matching.*). The breakdown keeps every component,
 * the weights used and human-readable reasons, so users and moderators can see WHY two listings
 * were suggested. A score is a suggestion, never a claim that the items are the same.
 */
export interface MatchSide {
  categoryId: string;
  categoryParentId: string | null;
  regionId: string;
  districtId: string | null;
  latitude: number | null;
  longitude: number | null;
  eventDate: Date;
}

export interface MatchInput {
  lost: MatchSide;
  found: MatchSide;
  /** pg_trgm word similarity between the listings' texts, 0..1. */
  textSimilarity: number;
}

export interface MatchResult {
  score: number;
  breakdown: MatchScoreBreakdown;
}

const DAY = 24 * 3600 * 1000;

export function categoryScore(a: MatchSide, b: MatchSide): number {
  if (a.categoryId === b.categoryId) return 1;
  const rootA = a.categoryParentId ?? a.categoryId;
  const rootB = b.categoryParentId ?? b.categoryId;
  return rootA === rootB ? 0.6 : 0;
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function locationScore(a: MatchSide, b: MatchSide): { score: number; km: number | null } {
  if (a.latitude != null && a.longitude != null && b.latitude != null && b.longitude != null) {
    const km = distanceKm(a.latitude, a.longitude, b.latitude, b.longitude);
    const score = km <= 1 ? 1 : km <= 3 ? 0.9 : km <= 10 ? 0.7 : km <= 30 ? 0.4 : km <= 100 ? 0.15 : 0;
    return { score, km };
  }
  if (a.regionId !== b.regionId) return { score: 0, km: null };
  if (a.districtId && b.districtId) return { score: a.districtId === b.districtId ? 1 : 0.5, km: null };
  return { score: 0.7, km: null };
}

/**
 * Found date should be on/after the lost date. Up to 2 days apart scores 1, then decays linearly
 * to 0 at maxGapDays. Found more than 2 days BEFORE it was lost is implausible → 0.
 */
export function dateScore(lostDate: Date, foundDate: Date, maxGapDays: number): { score: number; days: number } {
  const gap = Math.round((foundDate.getTime() - lostDate.getTime()) / DAY);
  if (gap < -2) return { score: 0, days: gap };
  const days = Math.abs(gap);
  if (days <= 2) return { score: 1, days };
  return { score: Math.max(0, 1 - (days - 2) / Math.max(1, maxGapDays - 2)), days };
}

const round = (n: number) => Math.round(n * 1000) / 1000;

export function scoreMatch(input: MatchInput, weights: MatchingWeights, maxGapDays: number): MatchResult {
  const category = categoryScore(input.lost, input.found);
  const text = Math.max(0, Math.min(1, input.textSimilarity));
  const loc = locationScore(input.lost, input.found);
  const date = dateScore(input.lost.eventDate, input.found.eventDate, maxGapDays);

  const reasons: MatchScoreBreakdown['reasons'] = [];
  if (category === 1) reasons.push({ key: 'matching.sameCategory' });
  else if (category > 0) reasons.push({ key: 'matching.relatedCategory' });
  if (text >= 0.3) reasons.push({ key: 'matching.similarDescription', params: { percent: Math.round(text * 100) } });
  if (loc.km != null && loc.score > 0) reasons.push({ key: 'matching.nearby', params: { km: Math.round(loc.km * 10) / 10 } });
  else if (loc.score === 1) reasons.push({ key: 'matching.sameDistrict' });
  else if (loc.score > 0) reasons.push({ key: 'matching.sameRegion' });
  if (date.score > 0) reasons.push({ key: 'matching.closeDates', params: { days: date.days } });

  const score = weights.category * category + weights.text * text + weights.location * loc.score + weights.date * date.score;
  return {
    score: round(score),
    breakdown: {
      category: round(category),
      text: round(text),
      location: round(loc.score),
      date: round(date.score),
      weights,
      reasons,
    },
  };
}
