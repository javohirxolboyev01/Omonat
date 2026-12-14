import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLE_RANK, type UserRole } from '@topdim/constants';
import { MIN_ROLE_KEY } from '../decorators/auth.decorators';
import { AppException } from '../exceptions/app.exception';
import type { AuthenticatedUser } from '../types/request-context';

/** Enforces @MinRole on the server. Frontend role checks are cosmetic only. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const minRole = this.reflector.getAllAndOverride<UserRole | undefined>(MIN_ROLE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!minRole) return true;
    const user = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>().user;
    if (!user) throw AppException.unauthorized();
    if (ROLE_RANK[user.role] < ROLE_RANK[minRole]) throw AppException.forbidden();
    return true;
  }
}

export function hasRole(user: Pick<AuthenticatedUser, 'role'> | undefined, minRole: UserRole): boolean {
  return !!user && ROLE_RANK[user.role] >= ROLE_RANK[minRole];
}
