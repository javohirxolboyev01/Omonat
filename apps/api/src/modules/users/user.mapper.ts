import type { User } from '@prisma/client';
import type { CurrentUser, PublicUser } from '@omonat/shared-types';
import { toLanguage } from '../../database/prisma/mappers';

export function toCurrentUser(user: User): CurrentUser {
  return {
    id: user.id,
    telegramId: user.telegramId.toString(),
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    hasPhoneNumber: !!user.phoneNumber,
    language: toLanguage(user.language),
    role: user.role,
    status: user.status,
    isVerified: user.isVerified,
    notificationsEnabled: user.notificationsEnabled,
    createdAt: user.createdAt.toISOString(),
  };
}

/** Privacy-preserving public profile: first name + last-name initial, no Telegram id, no phone. */
export function toPublicUser(
  user: Pick<User, 'id' | 'firstName' | 'lastName' | 'isVerified' | 'createdAt'>,
  resolvedListingsCount = 0,
): PublicUser {
  return {
    id: user.id,
    firstName: user.firstName,
    lastNameInitial: user.lastName ? `${[...user.lastName][0]?.toUpperCase()}.` : null,
    isVerified: user.isVerified,
    memberSince: user.createdAt.toISOString(),
    resolvedListingsCount,
  };
}
