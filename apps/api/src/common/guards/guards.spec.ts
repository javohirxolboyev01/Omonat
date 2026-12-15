import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { ErrorCode, UserRole } from '@omonat/constants';
import type { AppConfig } from '../../config/app-config.service';
import type { UserSessionService } from '../../modules/auth/user-session.service';
import { IS_INTERNAL_KEY, IS_PUBLIC_KEY, MIN_ROLE_KEY } from '../decorators/auth.decorators';
import { AppException } from '../exceptions/app.exception';
import type { AuthenticatedUser } from '../types/request-context';
import { AuthGuard } from './auth.guard';
import { hasRole, RolesGuard } from './roles.guard';

const INTERNAL_TOKEN = 'i'.repeat(40);

function reflectorWith(meta: Record<string, unknown>): Reflector {
  return { getAllAndOverride: (key: string) => meta[key] } as unknown as Reflector;
}

function contextFor(req: Record<string, unknown>, type = 'http'): ExecutionContext {
  return {
    getType: () => type,
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

const statusOf = async (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: unknown) => (e instanceof AppException ? e.getStatus() : e),
  );

describe('AuthGuard', () => {
  const config = { get: () => INTERNAL_TOKEN } as unknown as AppConfig;
  const user: AuthenticatedUser = { id: 'u1', role: UserRole.USER, language: 'uz-Latn' };
  const sessions = { authenticate: jest.fn() };
  const guard = (meta: Record<string, unknown> = {}) =>
    new AuthGuard(reflectorWith(meta), sessions as unknown as UserSessionService, config);

  beforeEach(() => sessions.authenticate.mockReset());

  it('requires a token on protected routes', async () => {
    expect(await statusOf(guard().canActivate(contextFor({ headers: {} })))).toBe(401);
    expect(await statusOf(guard().canActivate(contextFor({ headers: { authorization: 'Basic abc' } })))).toBe(401);
  });

  it('attaches the authenticated user for a valid bearer token', async () => {
    sessions.authenticate.mockResolvedValue(user);
    const req: Record<string, unknown> = { headers: { authorization: 'Bearer tok123' } };
    await expect(guard().canActivate(contextFor(req))).resolves.toBe(true);
    expect(sessions.authenticate).toHaveBeenCalledWith('tok123');
    expect(req.user).toBe(user);
  });

  it('propagates invalid-token errors on protected routes', async () => {
    sessions.authenticate.mockRejectedValue(AppException.unauthorized());
    expect(await statusOf(guard().canActivate(contextFor({ headers: { authorization: 'Bearer bad' } })))).toBe(401);
  });

  it('lets anonymous and bad-token requests through on public routes', async () => {
    const pub = guard({ [IS_PUBLIC_KEY]: true });
    await expect(pub.canActivate(contextFor({ headers: {} }))).resolves.toBe(true);
    sessions.authenticate.mockRejectedValue(AppException.unauthorized());
    await expect(pub.canActivate(contextFor({ headers: { authorization: 'Bearer bad' } }))).resolves.toBe(true);
  });

  it('still blocks suspended users on public routes', async () => {
    sessions.authenticate.mockRejectedValue(new AppException(ErrorCode.ACCOUNT_SUSPENDED, 403));
    const pub = guard({ [IS_PUBLIC_KEY]: true });
    expect(await statusOf(pub.canActivate(contextFor({ headers: { authorization: 'Bearer tok' } })))).toBe(403);
  });

  it('checks the internal token on bot-only routes and ignores JWTs there', async () => {
    const internal = guard({ [IS_INTERNAL_KEY]: true });
    await expect(internal.canActivate(contextFor({ headers: { 'x-internal-token': INTERNAL_TOKEN } }))).resolves.toBe(true);
    expect(await statusOf(internal.canActivate(contextFor({ headers: { 'x-internal-token': 'wrong' } })))).toBe(401);
    expect(await statusOf(internal.canActivate(contextFor({ headers: { authorization: 'Bearer tok' } })))).toBe(401);
    expect(sessions.authenticate).not.toHaveBeenCalled();
  });

  it('skips non-HTTP contexts', async () => {
    await expect(guard().canActivate(contextFor({}, 'rpc'))).resolves.toBe(true);
  });
});

describe('RolesGuard', () => {
  const guard = (minRole?: UserRole) => new RolesGuard(reflectorWith({ [MIN_ROLE_KEY]: minRole }));
  const as = (role?: UserRole) => contextFor(role ? { user: { id: 'u1', role, language: 'uz-Latn' } } : {});
  const run = (fn: () => boolean) => statusOf(Promise.resolve().then(fn));

  it('allows routes without @MinRole', async () => {
    expect(await run(() => guard().canActivate(as()))).toBe('ok');
  });

  it('enforces the role hierarchy', async () => {
    expect(await run(() => guard(UserRole.MODERATOR).canActivate(as(UserRole.USER)))).toBe(403);
    expect(await run(() => guard(UserRole.MODERATOR).canActivate(as(UserRole.MODERATOR)))).toBe('ok');
    expect(await run(() => guard(UserRole.MODERATOR).canActivate(as(UserRole.SUPER_ADMIN)))).toBe('ok');
    expect(await run(() => guard(UserRole.ADMIN).canActivate(as(UserRole.MODERATOR)))).toBe(403);
    expect(await run(() => guard(UserRole.ADMIN).canActivate(as()))).toBe(401);
  });

  it('hasRole mirrors the guard', () => {
    expect(hasRole(undefined, UserRole.USER)).toBe(false);
    expect(hasRole({ role: UserRole.ADMIN }, UserRole.MODERATOR)).toBe(true);
    expect(hasRole({ role: UserRole.USER }, UserRole.MODERATOR)).toBe(false);
  });
});
