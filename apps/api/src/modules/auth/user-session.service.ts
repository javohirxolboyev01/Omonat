import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ErrorCode, UserStatus, type UserRole } from '@topdim/constants';
import { AppException } from '../../common/exceptions/app.exception';
import type { AccessTokenPayload, AuthenticatedUser } from '../../common/types/request-context';
import { CacheService } from '../../infrastructure/cache/cache.service';
import { toLanguage } from '../../database/prisma/mappers';
import { PrismaService } from '../../database/prisma/prisma.service';

const SESSION_TTL_SECONDS = 60;

interface CachedSession {
  role: UserRole;
  status: UserStatus;
  language: AuthenticatedUser['language'];
}

/** Verifies access tokens and resolves the user's current role/status (cached briefly). */
@Injectable()
export class UserSessionService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  async authenticate(token: string): Promise<AuthenticatedUser> {
    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      throw AppException.unauthorized();
    }
    if (payload.typ !== 'access' || typeof payload.sub !== 'string') throw AppException.unauthorized();

    const session = await this.load(payload.sub);
    if (!session || session.status === UserStatus.DELETED) throw AppException.unauthorized();
    if (session.status === UserStatus.SUSPENDED) {
      throw new AppException(ErrorCode.ACCOUNT_SUSPENDED, HttpStatus.FORBIDDEN, 'Account suspended');
    }
    return { id: payload.sub, role: session.role, language: session.language };
  }

  async invalidate(userId: string): Promise<void> {
    await this.cache.del(this.key(userId));
  }

  private async load(userId: string): Promise<CachedSession | null> {
    const cached = await this.cache.get<CachedSession>(this.key(userId));
    if (cached) return cached;
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true, status: true, language: true } });
    if (!user) return null;
    const session: CachedSession = { role: user.role, status: user.status, language: toLanguage(user.language) };
    await this.cache.set(this.key(userId), session, SESSION_TTL_SECONDS);
    return session;
  }

  private key(userId: string) {
    return `session:${userId}`;
  }
}
