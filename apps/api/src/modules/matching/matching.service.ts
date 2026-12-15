import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ErrorCode, ListingStatus, ListingType, MatchStatus, NotificationType, type Language } from '@omonat/constants';
import type { ListingMatch, MatchScoreBreakdown } from '@omonat/shared-types';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { DAY_MS } from '../../common/utils/dates';
import { PrismaService } from '../../database/prisma/prisma.service';
import { BackgroundTasks } from '../../infrastructure/background/background-tasks.service';
import { MATCHING_TASK } from '../listings/listing-events.service';
import { ListingQueryService } from '../listings/listing-query.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import { scoreMatch, type MatchSide } from './scoring';

const MAX_CANDIDATES = 100;
const MAX_MATCHES_SHOWN = 30;

interface CandidateRow {
  id: string;
  userId: string;
  title: string;
  categoryId: string;
  categoryParentId: string | null;
  regionId: string;
  districtId: string | null;
  latitude: Prisma.Decimal | null;
  longitude: Prisma.Decimal | null;
  eventDate: Date;
  textSimilarity: number;
}

@Injectable()
export class MatchingService implements OnModuleInit {
  private readonly logger = new Logger(MatchingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationsService,
    private readonly listingQuery: ListingQueryService,
    private readonly tasks: BackgroundTasks,
  ) {}

  onModuleInit(): void {
    this.tasks.register<string>(MATCHING_TASK, (listingId) => this.runForListing(listingId), { attempts: 3, backoffMs: 10_000 });
  }

  /**
   * Finds and stores potential matches for a newly active listing. Idempotent: re-running updates
   * scores but never resurrects dismissed matches and never re-sends notifications.
   */
  async runForListing(listingId: string): Promise<{ stored: number; notified: number }> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, include: { category: { select: { parentId: true } } } });
    if (!listing || listing.status !== ListingStatus.ACTIVE) return { stored: 0, notified: 0 };

    const s = await this.settings.getAll();
    const weights = s['matching.weights'];
    const maxGap = s['matching.maxDateGapDays'];
    const opposite = listing.listingType === ListingType.LOST ? ListingType.FOUND : ListingType.LOST;
    const rootCategory = listing.category.parentId ?? listing.categoryId;
    const from = new Date(listing.eventDate.getTime() - maxGap * DAY_MS);
    const to = new Date(listing.eventDate.getTime() + maxGap * DAY_MS);

    // Candidate generation in SQL: opposite type, active, same category family, plausible dates,
    // and either the same region or clearly similar text. Final scoring happens below.
    const candidates = await this.prisma.$queryRaw<CandidateRow[]>(Prisma.sql`
      SELECT l.id, l."userId", l.title, l."categoryId", c."parentId" AS "categoryParentId", l."regionId", l."districtId",
             l.latitude, l.longitude, l."eventDate",
             GREATEST(word_similarity(${titleText(listing.searchText)}, l."searchText"), word_similarity(l."searchText", ${listing.searchText}), similarity(l."searchText", ${listing.searchText}))::float AS "textSimilarity"
      FROM "Listing" l JOIN "Category" c ON c.id = l."categoryId"
      WHERE l.status = 'ACTIVE'
        AND l."listingType"::text = ${opposite}
        AND l."userId" <> ${listing.userId}::uuid
        AND (l."categoryId" = ${rootCategory}::uuid OR c."parentId" = ${rootCategory}::uuid)
        AND l."eventDate" BETWEEN ${from} AND ${to}
        AND (l."regionId" = ${listing.regionId}::uuid OR similarity(l."searchText", ${listing.searchText}) > 0.3)
      ORDER BY "textSimilarity" DESC
      LIMIT ${MAX_CANDIDATES}`);

    const self: MatchSide = sideOf({ ...listing, categoryParentId: listing.category.parentId });
    let stored = 0;
    let notified = 0;
    for (const c of candidates) {
      const other = sideOf(c);
      const isLost = listing.listingType === ListingType.LOST;
      const { score, breakdown } = scoreMatch(
        { lost: isLost ? self : other, found: isLost ? other : self, textSimilarity: c.textSimilarity },
        weights,
        maxGap,
      );
      if (score < s['matching.suggestThreshold']) continue;

      const lostListingId = isLost ? listing.id : c.id;
      const foundListingId = isLost ? c.id : listing.id;
      const match = await this.prisma.listingMatch.upsert({
        where: { lostListingId_foundListingId: { lostListingId, foundListingId } },
        create: { lostListingId, foundListingId, score, breakdown: breakdown as unknown as Prisma.InputJsonValue },
        update: { score, breakdown: breakdown as unknown as Prisma.InputJsonValue },
      });
      stored++;

      if (score >= s['matching.notifyThreshold'] && !match.notifiedAt && match.status === MatchStatus.SUGGESTED) {
        // Claim the notification atomically so concurrent jobs cannot both send it.
        const { count } = await this.prisma.listingMatch.updateMany({ where: { id: match.id, notifiedAt: null }, data: { notifiedAt: new Date() } });
        if (count === 1) {
          const scorePercent = Math.round(score * 100);
          await Promise.all([
            this.notifications.notify({
              userId: listing.userId,
              type: NotificationType.MATCH_FOUND,
              params: { listingTitle: listing.title, scorePercent },
              payload: { listingId: listing.id, matchId: match.id },
              dedupeKey: `match:${match.id}:${listing.userId}`,
            }),
            this.notifications.notify({
              userId: c.userId,
              type: NotificationType.MATCH_FOUND,
              params: { listingTitle: c.title, scorePercent },
              payload: { listingId: c.id, matchId: match.id },
              dedupeKey: `match:${match.id}:${c.userId}`,
            }),
          ]);
          notified++;
        }
      }
    }
    this.logger.log(`Matching for ${listingId}: ${candidates.length} candidates, ${stored} stored, ${notified} notified`);
    return { stored, notified };
  }

  /** Matches for one of the viewer's listings (owner only). */
  async forListing(listingId: string, user: AuthenticatedUser, lang: Language): Promise<ListingMatch[]> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, select: { userId: true } });
    if (!listing || listing.userId !== user.id) throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);
    return this.load({ OR: [{ lostListingId: listingId }, { foundListingId: listingId }] }, [listingId], user, lang);
  }

  /** All matches across the viewer's listings. */
  async mine(user: AuthenticatedUser, lang: Language): Promise<ListingMatch[]> {
    const own = await this.prisma.listing.findMany({
      where: { userId: user.id, status: { in: [ListingStatus.ACTIVE, ListingStatus.MATCHED] } },
      select: { id: true },
    });
    const ids = own.map((l) => l.id);
    if (!ids.length) return [];
    return this.load({ OR: [{ lostListingId: { in: ids } }, { foundListingId: { in: ids } }] }, ids, user, lang);
  }

  async dismiss(matchId: string, user: AuthenticatedUser): Promise<void> {
    const match = await this.prisma.listingMatch.findUnique({
      where: { id: matchId },
      include: { lostListing: { select: { userId: true } }, foundListing: { select: { userId: true } } },
    });
    if (!match || (match.lostListing.userId !== user.id && match.foundListing.userId !== user.id)) {
      throw AppException.notFound(ErrorCode.NOT_FOUND);
    }
    await this.prisma.listingMatch.update({ where: { id: matchId }, data: { status: MatchStatus.DISMISSED } });
  }

  private async load(where: Prisma.ListingMatchWhereInput, myIds: string[], user: AuthenticatedUser, lang: Language): Promise<ListingMatch[]> {
    const matches = await this.prisma.listingMatch.findMany({
      where: {
        ...where,
        status: { not: MatchStatus.DISMISSED },
        lostListing: { status: { in: [ListingStatus.ACTIVE, ListingStatus.MATCHED] } },
        foundListing: { status: { in: [ListingStatus.ACTIVE, ListingStatus.MATCHED] } },
      },
      orderBy: { score: 'desc' },
      take: MAX_MATCHES_SHOWN,
    });
    const mine = new Set(myIds);
    const otherIds = matches.map((m) => (mine.has(m.lostListingId) ? m.foundListingId : m.lostListingId));
    const summaries = await this.listingQuery.summariesByIds([...new Set(otherIds)], user, lang);
    const byId = new Map(summaries.map((s) => [s.id, s]));
    return matches.flatMap((m) => {
      const myListingId = mine.has(m.lostListingId) ? m.lostListingId : m.foundListingId;
      const other = byId.get(myListingId === m.lostListingId ? m.foundListingId : m.lostListingId);
      if (!other) return [];
      return [
        {
          id: m.id,
          score: m.score,
          status: m.status,
          breakdown: m.breakdown as unknown as MatchScoreBreakdown,
          listing: other,
          myListingId,
          createdAt: m.createdAt.toISOString(),
        },
      ];
    });
  }
}

function sideOf(l: {
  categoryId: string;
  categoryParentId: string | null;
  regionId: string;
  districtId: string | null;
  latitude: Prisma.Decimal | null;
  longitude: Prisma.Decimal | null;
  eventDate: Date;
}): MatchSide {
  return {
    categoryId: l.categoryId,
    categoryParentId: l.categoryParentId,
    regionId: l.regionId,
    districtId: l.districtId,
    latitude: l.latitude == null ? null : Number(l.latitude),
    longitude: l.longitude == null ? null : Number(l.longitude),
    eventDate: l.eventDate,
  };
}

/** The first ~12 words of the normalized text (mostly the title) for word-similarity probing. */
function titleText(searchText: string): string {
  return searchText.split(' ').slice(0, 12).join(' ');
}
