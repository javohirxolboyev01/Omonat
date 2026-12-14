import { describe, expect, it } from 'vitest';
import { deepLinkToPath, resolveStartPath } from './deep-link';

const LISTING_ID = '0f8fad5b-d9cb-469f-a165-70867728950e';
const CONV_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const compact = (id: string) => id.replace(/-/g, '');

describe('deepLinkToPath', () => {
  it('maps every deep link kind to a route', () => {
    expect(deepLinkToPath({ kind: 'home' })).toBeNull();
    expect(deepLinkToPath({ kind: 'lost' })).toBe('/create/lost');
    expect(deepLinkToPath({ kind: 'found' })).toBe('/create/found');
    expect(deepLinkToPath({ kind: 'search' })).toBe('/search');
    expect(deepLinkToPath({ kind: 'listing', listingId: LISTING_ID })).toBe(`/listings/${LISTING_ID}`);
    expect(deepLinkToPath({ kind: 'conversation', conversationId: CONV_ID })).toBe(`/conversations/${CONV_ID}`);
  });

  it('returns null for missing links', () => {
    expect(deepLinkToPath(null)).toBeNull();
    expect(deepLinkToPath(undefined)).toBeNull();
  });
});

describe('resolveStartPath', () => {
  it('prefers the server-validated link', () => {
    expect(resolveStartPath({ kind: 'found' }, '?startapp=lost')).toBe('/create/found');
  });

  it('falls back to the startapp query parameter', () => {
    expect(resolveStartPath(null, '?startapp=lost')).toBe('/create/lost');
    expect(resolveStartPath(null, `?startapp=listing_${compact(LISTING_ID)}`)).toBe(`/listings/${LISTING_ID}`);
    expect(resolveStartPath({ kind: 'home' }, `?startapp=conv_${compact(CONV_ID)}`)).toBe(`/conversations/${CONV_ID}`);
  });

  it('ignores invalid or malicious parameters', () => {
    expect(resolveStartPath(null, '')).toBeNull();
    expect(resolveStartPath(null, '?startapp=listing_123')).toBeNull();
    expect(resolveStartPath(null, '?startapp=%2F%2Fevil.com')).toBeNull();
    expect(resolveStartPath(null, '?startapp=admin')).toBeNull();
  });
});
