import { Injectable } from '@nestjs/common';
import type { MediaSize } from '@topdim/constants';
import { AppConfig } from '../../config/app-config.service';
import { hmacSha256, safeEqual } from '../../common/utils/crypto';

/**
 * Short-lived signed media URLs served by the API. The browser never sees Telegram file URLs
 * (which embed the bot token). Expiry is rounded to buckets so the same image keeps the same URL
 * for a while and browsers can cache it.
 */
@Injectable()
export class MediaUrlSigner {
  private readonly secret: string;
  private readonly ttl: number;
  private readonly base: string;

  constructor(config: AppConfig) {
    this.secret = config.get('MEDIA_URL_SECRET');
    this.ttl = config.get('MEDIA_URL_TTL_SECONDS');
    this.base = `${config.get('API_PUBLIC_URL').replace(/\/$/, '')}/api/v1/media`;
  }

  url(mediaId: string, size: MediaSize, now = Date.now()): string {
    const bucket = Math.floor(this.ttl / 2);
    const exp = (Math.floor(now / 1000 / bucket) + 1) * bucket + Math.floor(this.ttl / 2);
    return `${this.base}/${mediaId}/content?size=${size}&exp=${exp}&sig=${this.sign(mediaId, size, exp)}`;
  }

  verify(mediaId: string, size: MediaSize, exp: number, sig: string, now = Date.now()): boolean {
    if (!Number.isInteger(exp) || exp * 1000 < now) return false;
    return safeEqual(this.sign(mediaId, size, exp), sig);
  }

  private sign(mediaId: string, size: MediaSize, exp: number): string {
    return hmacSha256(this.secret, `${mediaId}:${size}:${exp}`).toString('base64url');
  }
}
