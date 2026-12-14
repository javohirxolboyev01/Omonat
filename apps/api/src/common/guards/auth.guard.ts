import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '@topdim/constants';
import type { Request } from 'express';
import { AppConfig } from '../../config/app-config.service';
import { UserSessionService } from '../../modules/auth/user-session.service';
import { IS_INTERNAL_KEY, IS_PUBLIC_KEY } from '../decorators/auth.decorators';
import { AppException } from '../exceptions/app.exception';
import { safeEqual } from '../utils/crypto';

/**
 * Global authentication guard.
 *  - @Internal routes: require X-Internal-Token (bot → API), constant-time comparison.
 *  - @Public routes: attach the user if a valid token is present, never fail.
 *  - everything else: require a valid access token of an ACTIVE user.
 * Role and status come from the database (cached ~60 s), not the token, so suspensions and
 * demotions apply quickly even though access tokens live for 15 minutes.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: UserSessionService,
    private readonly config: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const targets = [context.getHandler(), context.getClass()];
    const req = context.switchToHttp().getRequest<Request & { user?: unknown }>();

    if (this.reflector.getAllAndOverride<boolean>(IS_INTERNAL_KEY, targets)) {
      const token = req.headers['x-internal-token'];
      if (typeof token !== 'string' || !safeEqual(token, this.config.get('INTERNAL_API_TOKEN'))) {
        throw AppException.unauthorized();
      }
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets) ?? false;
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;

    if (!token) {
      if (isPublic) return true;
      throw AppException.unauthorized();
    }

    try {
      req.user = await this.sessions.authenticate(token);
      return true;
    } catch (e) {
      if (isPublic && !(e instanceof AppException && e.code === ErrorCode.ACCOUNT_SUSPENDED)) return true;
      throw e;
    }
  }
}
