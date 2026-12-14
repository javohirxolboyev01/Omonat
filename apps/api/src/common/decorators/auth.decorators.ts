import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { UserRole } from '@topdim/constants';
import type { AuthenticatedUser } from '../types/request-context';

export const IS_PUBLIC_KEY = 'isPublic';
/** Route needs no authentication. If a valid token is present the user is still attached (optional auth). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const MIN_ROLE_KEY = 'minRole';
/** Route requires at least this role (USER < MODERATOR < ADMIN < SUPER_ADMIN). Enforced by RolesGuard. */
export const MinRole = (role: UserRole) => SetMetadata(MIN_ROLE_KEY, role);

export const IS_INTERNAL_KEY = 'isInternal';
/** Route is only for the bot process (X-Internal-Token). JWT auth is skipped. */
export const Internal = () => SetMetadata(IS_INTERNAL_KEY, true);

export const RAW_RESPONSE_KEY = 'rawResponse';
/** Skip the `{ data }` envelope (binary responses, provider webhooks with their own protocol). */
export const RawResponse = () => SetMetadata(RAW_RESPONSE_KEY, true);

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
  return ctx.switchToHttp().getRequest<{ user: AuthenticatedUser }>().user;
});

/** The current user or undefined on @Public routes. */
export const OptionalUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthenticatedUser | undefined => {
  return ctx.switchToHttp().getRequest<{ user?: AuthenticatedUser }>().user;
});
