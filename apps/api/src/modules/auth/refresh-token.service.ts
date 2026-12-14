import { Injectable, Logger } from '@nestjs/common';
import { ErrorCode } from '@topdim/constants';
import { randomUUID } from 'node:crypto';
import { AppConfig } from '../../config/app-config.service';
import { AppException } from '../../common/exceptions/app.exception';
import { randomToken, sha256Hex } from '../../common/utils/crypto';
import type { RequestMeta } from '../../common/utils/request';
import { addDays } from '../../common/utils/dates';
import { PrismaService } from '../../database/prisma/prisma.service';

/**
 * Opaque refresh tokens with rotation and reuse detection:
 *  - only SHA-256 hashes are stored;
 *  - every refresh revokes the presented token and issues a new one in the same family;
 *  - presenting an already-rotated token means it was stolen or replayed → the whole family is revoked.
 */
@Injectable()
export class RefreshTokenService {
  private readonly logger = new Logger(RefreshTokenService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  async issue(userId: string, meta: RequestMeta, familyId: string = randomUUID()): Promise<{ token: string; id: string }> {
    const token = randomToken(48);
    const row = await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: sha256Hex(token),
        expiresAt: addDays(new Date(), this.config.get('REFRESH_TOKEN_TTL_DAYS')),
        userAgent: meta.userAgent,
        ipAddress: meta.ip,
      },
      select: { id: true },
    });
    return { token, id: row.id };
  }

  async rotate(token: string, meta: RequestMeta): Promise<{ userId: string; token: string }> {
    const invalid = () => AppException.unauthorized(ErrorCode.REFRESH_TOKEN_INVALID);
    const existing = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256Hex(token) } });
    if (!existing) throw invalid();

    if (existing.revokedAt) {
      this.logger.warn(`Refresh token reuse detected for user ${existing.userId}; revoking family`);
      await this.revokeFamily(existing.familyId);
      throw invalid();
    }
    if (existing.expiresAt <= new Date()) throw invalid();

    const next = randomToken(48);
    // Conditional update guarantees only one concurrent refresh can win.
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.refreshToken.create({
        data: {
          userId: existing.userId,
          familyId: existing.familyId,
          tokenHash: sha256Hex(next),
          expiresAt: addDays(new Date(), this.config.get('REFRESH_TOKEN_TTL_DAYS')),
          userAgent: meta.userAgent,
          ipAddress: meta.ip,
        },
        select: { id: true },
      });
      const { count } = await tx.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: new Date(), replacedById: created.id },
      });
      if (count !== 1) throw invalid();
      return { userId: existing.userId, token: next };
    });
  }

  async revoke(token: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { tokenHash: sha256Hex(token), revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }
}
