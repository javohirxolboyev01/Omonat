import { Injectable } from '@nestjs/common';
import { ErrorCode, PUBLIC_LISTING_STATUSES, type Language } from '@topdim/constants';
import type { FavoriteItem, Paginated } from '@topdim/shared-types';
import type { ListingStatus } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { paginated, toSkipTake, type PageParams } from '../../common/utils/pagination';
import { PrismaService } from '../../database/prisma/prisma.service';
import { MediaUrlSigner } from '../media/media-url.signer';
import { listingSummaryInclude, toListingSummary } from '../listings/listing.mapper';

@Injectable()
export class FavoritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly signer: MediaUrlSigner,
  ) {}

  async list(user: AuthenticatedUser, page: PageParams, lang: Language): Promise<Paginated<FavoriteItem>> {
    // Only listings that are still public are shown.
    const where = { userId: user.id, listing: { status: { in: PUBLIC_LISTING_STATUSES as ListingStatus[] } } };
    const [rows, total] = await Promise.all([
      this.prisma.favorite.findMany({
        where,
        include: { listing: { include: listingSummaryInclude(user.id) } },
        orderBy: { createdAt: 'desc' },
        ...toSkipTake(page),
      }),
      this.prisma.favorite.count({ where }),
    ]);
    return paginated(
      rows.map((f) => ({
        listing: toListingSummary(f.listing, { lang, signer: this.signer, privileged: f.listing.userId === user.id }),
        createdAt: f.createdAt.toISOString(),
      })),
      total,
      page,
    );
  }

  async add(user: AuthenticatedUser, listingId: string): Promise<void> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, select: { status: true } });
    if (!listing || !(PUBLIC_LISTING_STATUSES as readonly string[]).includes(listing.status)) {
      throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);
    }
    await this.prisma.favorite.upsert({
      where: { userId_listingId: { userId: user.id, listingId } },
      create: { userId: user.id, listingId },
      update: {},
    });
  }

  async remove(user: AuthenticatedUser, listingId: string): Promise<void> {
    await this.prisma.favorite.deleteMany({ where: { userId: user.id, listingId } });
  }
}
