import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ErrorCode, languageFromTelegram, parseDeepLink, UserStatus } from '@topdim/constants';
import type { AuthResponse, AuthTokens } from '@topdim/shared-types';
import type { User } from '@prisma/client';
import { AppConfig } from '../../config/app-config.service';
import { AppException } from '../../common/exceptions/app.exception';
import type { AccessTokenPayload } from '../../common/types/request-context';
import type { RequestMeta } from '../../common/utils/request';
import { toDbLanguage, toLanguage } from '../../database/prisma/mappers';
import { TelegramAuthService } from '../../infrastructure/telegram/telegram-auth.service';
import { AuditService } from '../audit/audit.service';
import { toCurrentUser } from '../users/user.mapper';
import { UsersRepository } from '../users/users.repository';
import { RefreshTokenService } from './refresh-token.service';
import { UserSessionService } from './user-session.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly telegramAuth: TelegramAuthService,
    private readonly users: UsersRepository,
    private readonly jwt: JwtService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly sessions: UserSessionService,
    private readonly audit: AuditService,
    private readonly config: AppConfig,
  ) {}

  /**
   * Exchange verified Telegram initData for TOPDIM tokens. The Telegram user id comes ONLY from
   * the signed initData; nothing else the client sends is used as identity.
   */
  async loginWithTelegram(initData: string, meta: RequestMeta): Promise<AuthResponse> {
    const verified = this.telegramAuth.verify(initData);
    const tg = verified.user;
    const user = await this.users.upsertFromTelegram(
      BigInt(tg.id),
      {
        firstName: tg.first_name.slice(0, 128),
        lastName: tg.last_name?.slice(0, 128) ?? null,
        username: tg.username?.slice(0, 64) ?? null,
      },
      { language: toDbLanguage(languageFromTelegram(tg.language_code, this.config.get('DEFAULT_LANGUAGE'))) },
    );
    this.assertActive(user);
    await this.sessions.invalidate(user.id);

    const tokens = await this.issueTokens(user, meta);
    await this.audit.record({ actorId: user.id, action: 'auth.login', entityType: 'User', entityId: user.id, ipAddress: meta.ip });
    return { ...tokens, user: toCurrentUser(user), deepLink: parseDeepLink(verified.startParam) };
  }

  async refresh(refreshToken: string, meta: RequestMeta): Promise<AuthTokens> {
    const rotated = await this.refreshTokens.rotate(refreshToken, meta);
    const user = await this.users.findById(rotated.userId);
    if (!user) throw AppException.unauthorized(ErrorCode.REFRESH_TOKEN_INVALID);
    this.assertActive(user);
    return {
      accessToken: await this.signAccess(user),
      accessTokenExpiresIn: this.config.get('JWT_ACCESS_TTL_SECONDS'),
      refreshToken: rotated.token,
    };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.refreshTokens.revoke(refreshToken);
  }

  private async issueTokens(user: User, meta: RequestMeta): Promise<AuthTokens> {
    const refresh = await this.refreshTokens.issue(user.id, meta);
    return {
      accessToken: await this.signAccess(user),
      accessTokenExpiresIn: this.config.get('JWT_ACCESS_TTL_SECONDS'),
      refreshToken: refresh.token,
    };
  }

  private signAccess(user: User): Promise<string> {
    const payload: AccessTokenPayload = { sub: user.id, role: user.role, lang: toLanguage(user.language), typ: 'access' };
    return this.jwt.signAsync(payload);
  }

  private assertActive(user: User): void {
    if (user.status === UserStatus.SUSPENDED) {
      throw new AppException(ErrorCode.ACCOUNT_SUSPENDED, HttpStatus.FORBIDDEN, 'Account suspended');
    }
    if (user.status === UserStatus.DELETED) throw AppException.unauthorized();
  }
}
