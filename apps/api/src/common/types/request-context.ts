import type { Language, UserRole } from '@omonat/constants';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  language: Language;
}

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  lang: Language;
  typ: 'access';
}
