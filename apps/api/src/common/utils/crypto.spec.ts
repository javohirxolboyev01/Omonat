import { createHmac } from 'node:crypto';
import { hmacSha256, randomToken, safeEqual, sha256Hex } from './crypto';

describe('crypto utils', () => {
  it('safeEqual compares strings of equal and different length', () => {
    expect(safeEqual('secret', 'secret')).toBe(true);
    expect(safeEqual('secret', 'secreT')).toBe(false);
    expect(safeEqual('secret', 'secret-longer')).toBe(false);
    expect(safeEqual('', '')).toBe(true);
  });

  it('sha256Hex matches the known digest', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('hmacSha256 matches node crypto', () => {
    expect(hmacSha256('key', 'data').toString('hex')).toBe(createHmac('sha256', 'key').update('data').digest('hex'));
  });

  it('randomToken is url-safe and unique', () => {
    const a = randomToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a).toHaveLength(64); // 48 bytes → 64 base64url chars
    expect(randomToken()).not.toBe(a);
  });
});
