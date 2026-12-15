import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { DEFAULT_LANGUAGE, isLanguage, type Language } from '@omonat/constants';
import type { AuthenticatedUser } from '../types/request-context';

/**
 * Resolves the response language: explicit Accept-Language (if a supported tag) → user's stored
 * preference → default.
 */
export const Lang = createParamDecorator((_data: unknown, ctx: ExecutionContext): Language => {
  const req = ctx.switchToHttp().getRequest<{ headers: Record<string, string | undefined>; user?: AuthenticatedUser }>();
  const header = req.headers['accept-language']?.split(',')[0]?.trim();
  if (isLanguage(header)) return header;
  return req.user?.language ?? DEFAULT_LANGUAGE;
});
