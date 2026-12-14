import { Injectable } from '@nestjs/common';
import { ListingStatus, type Prisma, type User } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByTelegramId(telegramId: bigint): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { telegramId } });
  }

  findSession(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: { id: true, role: true, status: true, language: true } });
  }

  upsertFromTelegram(
    telegramId: bigint,
    profile: { firstName: string; lastName: string | null; username: string | null },
    createDefaults: Pick<Prisma.UserCreateInput, 'language'>,
  ): Promise<User> {
    return this.prisma.user.upsert({
      where: { telegramId },
      create: { telegramId, ...profile, ...createDefaults, lastActiveAt: new Date() },
      update: { ...profile, lastActiveAt: new Date() },
    });
  }

  update(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return this.prisma.user.update({ where: { id }, data });
  }

  countResolvedListings(userId: string): Promise<number> {
    return this.prisma.listing.count({ where: { userId, status: ListingStatus.RESOLVED } });
  }

  touchLastActive(id: string): Promise<unknown> {
    return this.prisma.user.update({ where: { id }, data: { lastActiveAt: new Date() }, select: { id: true } });
  }
}
