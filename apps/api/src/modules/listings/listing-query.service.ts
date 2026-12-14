import { Injectable } from '@nestjs/common';
import { PUBLIC_LISTING_STATUSES, UserRole, type Language } from '@topdim/constants';
import type { ListingSummary } from '@topdim/shared-types';
import { hasRole } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { PrismaService } from '../../database/prisma/prisma.service';
import { MediaUrlSigner } from '../media/media-url.signer';
import { listingSummaryInclude, toListingSummary } from './listing.mapper';

/** Loads listing summaries for a set of ids in one query (no N+1), preserving the given order. */
@Injectable()
export class ListingQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly signer: MediaUrlSigner,
  ) {}

  async summariesByIds(ids: string[], viewer: AuthenticatedUser | undefined, lang: Language): Promise<ListingSummary[]> {
    if (!ids.length) return [];
    const rows = await this.prisma.listing.findMany({ where: { id: { in: ids } }, include: listingSummaryInclude(viewer?.id) });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const isModerator = hasRole(viewer, UserRole.MODERATOR);
    return ids
      .map((id) => byId.get(id))
      .filter((r): r is NonNullable<typeof r> => !!r)
      .map((r) => toListingSummary(r, { lang, signer: this.signer, privileged: isModerator || r.userId === viewer?.id }));
  }

  isPublicStatus(status: string): boolean {
    return (PUBLIC_LISTING_STATUSES as readonly string[]).includes(status);
  }
}
