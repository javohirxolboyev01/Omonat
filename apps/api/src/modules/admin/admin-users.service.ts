import { Injectable } from '@nestjs/common';
import { ErrorCode, NotificationType, ROLE_RANK, UserRole, UserStatus } from '@omonat/constants';
import type { AdminUser, Paginated } from '@omonat/shared-types';
import type { AdminUpdateUserInput, AdminUsersQuery } from '@omonat/validation';
import type { Prisma, User } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { paginated, toSkipTake } from '../../common/utils/pagination';
import { toLanguage } from '../../database/prisma/mappers';
import { PrismaService } from '../../database/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RefreshTokenService } from '../auth/refresh-token.service';
import { UserSessionService } from '../auth/user-session.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: UserSessionService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(query: AdminUsersQuery): Promise<Paginated<AdminUser>> {
    const q = query.q?.replace(/^@/, '');
    const where: Prisma.UserWhereInput = {
      role: query.role,
      status: query.status,
      ...(q
        ? {
            OR: [
              { firstName: { contains: q, mode: 'insensitive' } },
              { lastName: { contains: q, mode: 'insensitive' } },
              { username: { contains: q, mode: 'insensitive' } },
              ...(/^\d{3,20}$/.test(q) ? [{ telegramId: BigInt(q) }] : []),
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: { _count: { select: { listings: true, reportsAgainst: true } } },
        orderBy: { createdAt: 'desc' },
        ...toSkipTake(query),
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginated(rows.map(toAdminUser), total, query);
  }

  /**
   * Role/status changes with a strict hierarchy:
   *  - nobody can change themselves;
   *  - you can only act on users whose role is below yours;
   *  - MODERATORs may only suspend/reactivate regular users;
   *  - granting ADMIN or SUPER_ADMIN requires SUPER_ADMIN.
   */
  async update(actor: AuthenticatedUser, id: string, input: AdminUpdateUserInput, ip: string | null): Promise<AdminUser> {
    if (actor.id === id) throw AppException.forbidden(ErrorCode.CANNOT_MODIFY_SELF);
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw AppException.notFound();
    const actorRank = ROLE_RANK[actor.role];
    if (ROLE_RANK[target.role] >= actorRank) throw AppException.forbidden();
    if (input.role) {
      if (actor.role === UserRole.MODERATOR) throw AppException.forbidden();
      if (ROLE_RANK[input.role] >= ROLE_RANK[UserRole.ADMIN] && actor.role !== UserRole.SUPER_ADMIN) throw AppException.forbidden();
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        role: input.role,
        status: input.status,
        suspendedReason: input.status === UserStatus.SUSPENDED ? input.reason : input.status === UserStatus.ACTIVE ? null : undefined,
      },
      include: { _count: { select: { listings: true, reportsAgainst: true } } },
    });
    await this.sessions.invalidate(id);
    if (input.status === UserStatus.SUSPENDED && target.status !== UserStatus.SUSPENDED) {
      await this.refreshTokens.revokeAllForUser(id);
      await this.notifications.notify({
        userId: id,
        type: NotificationType.ACCOUNT_SUSPENDED,
        params: { reason: input.reason },
        dedupeKey: `suspended:${id}:${Date.now()}`,
      });
    }
    await this.audit.record({
      actorId: actor.id,
      action: 'user.update',
      entityType: 'User',
      entityId: id,
      metadata: { before: { role: target.role, status: target.status }, after: { role: updated.role, status: updated.status }, reason: input.reason },
      ipAddress: ip,
    });
    return toAdminUser(updated);
  }
}

function toAdminUser(u: User & { _count: { listings: number; reportsAgainst: number } }): AdminUser {
  return {
    id: u.id,
    telegramId: u.telegramId.toString(),
    firstName: u.firstName,
    lastName: u.lastName,
    username: u.username,
    role: u.role,
    status: u.status,
    language: toLanguage(u.language),
    isVerified: u.isVerified,
    listingsCount: u._count.listings,
    reportsAgainstCount: u._count.reportsAgainst,
    createdAt: u.createdAt.toISOString(),
    lastActiveAt: u.lastActiveAt?.toISOString() ?? null,
  };
}
