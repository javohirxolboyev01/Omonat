import { Injectable } from '@nestjs/common';
import { ErrorCode } from '@topdim/constants';
import { AppConfig } from '../../config/app-config.service';
import { AppException } from '../../common/exceptions/app.exception';
import { hmacSha256, safeEqual } from '../../common/utils/crypto';

export interface TelegramInitUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
}

export interface VerifiedInitData {
  user: TelegramInitUser;
  authDate: Date;
  startParam: string | null;
  queryId: string | null;
}

/**
 * Validates Telegram Mini App initData exactly as documented at
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app :
 *
 *   data_check_string = all received fields except `hash`, sorted by key, "key=value" joined by "\n"
 *   secret_key        = HMAC_SHA256(key = "WebAppData", message = bot_token)
 *   valid             = hex(HMAC_SHA256(key = secret_key, message = data_check_string)) == hash
 *
 * plus a freshness check on auth_date. Nothing from the client is trusted until this passes.
 */
@Injectable()
export class TelegramAuthService {
  private readonly secretKey: Buffer;
  private readonly maxAgeSeconds: number;

  constructor(config: AppConfig) {
    this.secretKey = hmacSha256('WebAppData', config.get('TELEGRAM_BOT_TOKEN'));
    this.maxAgeSeconds = config.get('TELEGRAM_INIT_DATA_MAX_AGE_SECONDS');
  }

  verify(initData: string, now: Date = new Date()): VerifiedInitData {
    const invalid = (msg: string) => AppException.unauthorized(ErrorCode.INIT_DATA_INVALID, msg);

    let params: URLSearchParams;
    try {
      params = new URLSearchParams(initData);
    } catch {
      throw invalid('Malformed initData');
    }

    const hash = params.get('hash');
    if (!hash || !/^[0-9a-f]{64}$/.test(hash)) throw invalid('Missing hash');

    const keys = [...params.keys()];
    if (new Set(keys).size !== keys.length) throw invalid('Duplicate keys');

    const dataCheckString = keys
      .filter((k) => k !== 'hash')
      .sort()
      .map((k) => `${k}=${params.get(k)}`)
      .join('\n');

    const expected = hmacSha256(this.secretKey, dataCheckString).toString('hex');
    if (!safeEqual(expected, hash)) throw invalid('Signature mismatch');

    const authDateSec = Number(params.get('auth_date'));
    if (!Number.isInteger(authDateSec) || authDateSec <= 0) throw invalid('Missing auth_date');
    const ageSeconds = now.getTime() / 1000 - authDateSec;
    // Small allowance for clock skew in the future direction.
    if (ageSeconds > this.maxAgeSeconds || ageSeconds < -60) {
      throw AppException.unauthorized(ErrorCode.INIT_DATA_EXPIRED, 'initData expired');
    }

    const rawUser = params.get('user');
    if (!rawUser) throw invalid('Missing user');
    let user: TelegramInitUser;
    try {
      user = JSON.parse(rawUser) as TelegramInitUser;
    } catch {
      throw invalid('Malformed user');
    }
    if (!Number.isSafeInteger(user.id) || user.id <= 0 || typeof user.first_name !== 'string') {
      throw invalid('Malformed user');
    }

    return {
      user,
      authDate: new Date(authDateSec * 1000),
      startParam: params.get('start_param'),
      queryId: params.get('query_id'),
    };
  }
}
