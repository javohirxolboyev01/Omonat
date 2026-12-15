import { createHmac } from 'node:crypto';
import { ErrorCode } from '@omonat/constants';
import { AppException } from '../../common/exceptions/app.exception';
import type { AppConfig } from '../../config/app-config.service';
import { TelegramAuthService } from './telegram-auth.service';

const BOT_TOKEN = '123456:TEST-bot-token';
const MAX_AGE = 3600;
const NOW = new Date('2026-12-15T10:00:00Z');
const nowSec = Math.floor(NOW.getTime() / 1000);

const config = {
  get: (key: string) => ({ TELEGRAM_BOT_TOKEN: BOT_TOKEN, TELEGRAM_INIT_DATA_MAX_AGE_SECONDS: MAX_AGE })[key],
} as unknown as AppConfig;

/** Builds initData signed the way Telegram signs it. */
function sign(fields: Record<string, string>, token = BOT_TOKEN): string {
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const dcs = Object.keys(fields)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join('\n');
  const hash = createHmac('sha256', secret).update(dcs).digest('hex');
  return new URLSearchParams({ ...fields, hash }).toString();
}

const user = { id: 987654321, first_name: 'Ali', username: 'ali', language_code: 'uz' };
const fields = (over: Record<string, string> = {}) => ({
  auth_date: String(nowSec - 60),
  query_id: 'AAE123',
  user: JSON.stringify(user),
  ...over,
});

function codeOf(fn: () => unknown): ErrorCode | undefined {
  try {
    fn();
  } catch (e) {
    if (e instanceof AppException) return e.code;
    throw e;
  }
  return undefined;
}

describe('TelegramAuthService.verify', () => {
  const service = new TelegramAuthService(config);

  it('accepts correctly signed, fresh initData', () => {
    const result = service.verify(sign(fields({ start_param: 'listing_abc' })), NOW);
    expect(result.user).toEqual(user);
    expect(result.startParam).toBe('listing_abc');
    expect(result.queryId).toBe('AAE123');
    expect(result.authDate.getTime()).toBe((nowSec - 60) * 1000);
  });

  it('rejects data signed with another bot token', () => {
    expect(codeOf(() => service.verify(sign(fields(), '999:OTHER'), NOW))).toBe(ErrorCode.INIT_DATA_INVALID);
  });

  it('rejects tampered fields', () => {
    const tampered = sign(fields()).replace(encodeURIComponent('987654321'), encodeURIComponent('111111111'));
    expect(codeOf(() => service.verify(tampered, NOW))).toBe(ErrorCode.INIT_DATA_INVALID);
  });

  it('rejects a missing or malformed hash', () => {
    expect(codeOf(() => service.verify(new URLSearchParams(fields()).toString(), NOW))).toBe(ErrorCode.INIT_DATA_INVALID);
    expect(codeOf(() => service.verify(`${new URLSearchParams(fields())}&hash=xyz`, NOW))).toBe(ErrorCode.INIT_DATA_INVALID);
  });

  it('rejects duplicate keys', () => {
    expect(codeOf(() => service.verify(`${sign(fields())}&auth_date=1`, NOW))).toBe(ErrorCode.INIT_DATA_INVALID);
  });

  it('rejects expired data and data from the future', () => {
    expect(codeOf(() => service.verify(sign(fields({ auth_date: String(nowSec - MAX_AGE - 1) })), NOW))).toBe(
      ErrorCode.INIT_DATA_EXPIRED,
    );
    expect(codeOf(() => service.verify(sign(fields({ auth_date: String(nowSec + 120) })), NOW))).toBe(ErrorCode.INIT_DATA_EXPIRED);
  });

  it('rejects a signed but malformed user', () => {
    expect(codeOf(() => service.verify(sign(fields({ user: '{not json' })), NOW))).toBe(ErrorCode.INIT_DATA_INVALID);
    expect(codeOf(() => service.verify(sign(fields({ user: JSON.stringify({ id: -1, first_name: 'X' }) })), NOW))).toBe(
      ErrorCode.INIT_DATA_INVALID,
    );
    const { user: _omit, ...noUser } = fields();
    expect(codeOf(() => service.verify(sign(noUser), NOW))).toBe(ErrorCode.INIT_DATA_INVALID);
  });

  it('responds with 401', () => {
    expect(() => service.verify('garbage', NOW)).toThrow(AppException);
    try {
      service.verify('garbage', NOW);
    } catch (e) {
      expect((e as AppException).getStatus()).toBe(401);
    }
  });
});
