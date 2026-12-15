import { Injectable } from '@nestjs/common';
import { ErrorCode, UserStatus } from '@omonat/constants';
import type { CurrentUser, PublicUser } from '@omonat/shared-types';
import type { UpdateMeInput } from '@omonat/validation';
import { AppException } from '../../common/exceptions/app.exception';
import { toDbLanguage } from '../../database/prisma/mappers';
import { UserSessionService } from '../auth/user-session.service';
import { toCurrentUser, toPublicUser } from './user.mapper';
import { UsersRepository } from './users.repository';

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: UserSessionService,
  ) {}

  async getMe(userId: string): Promise<CurrentUser> {
    const user = await this.users.findById(userId);
    if (!user) throw AppException.notFound();
    return toCurrentUser(user);
  }

  async updateMe(userId: string, input: UpdateMeInput): Promise<CurrentUser> {
    const user = await this.users.update(userId, {
      language: input.language ? toDbLanguage(input.language) : undefined,
      notificationsEnabled: input.notificationsEnabled,
    });
    await this.sessions.invalidate(userId);
    return toCurrentUser(user);
  }

  async getPublicProfile(id: string): Promise<PublicUser> {
    const user = await this.users.findById(id);
    if (!user || user.status === UserStatus.DELETED) throw AppException.notFound(ErrorCode.NOT_FOUND);
    return toPublicUser(user, await this.users.countResolvedListings(id));
  }
}
