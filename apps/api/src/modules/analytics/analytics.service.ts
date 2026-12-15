import { Injectable } from '@nestjs/common';
import { ListingStatus, PaymentStatus, pickLocalized, ReportStatus, UserStatus, type Language } from '@omonat/constants';
import type { AdminAnalytics, AdminDashboard } from '@omonat/shared-types';
import { Prisma } from '@prisma/client';
import { DAY_MS } from '../../common/utils/dates';
import { asLocalized } from '../../database/prisma/mappers';
import { PrismaService } from '../../database/prisma/prisma.service';
import { BackgroundTasks } from '../../infrastructure/background/background-tasks.service';

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: BackgroundTasks,
  ) {}

  async dashboard(): Promise<AdminDashboard> {
    const weekAgo = new Date(Date.now() - 7 * DAY_MS);
    const p = this.prisma;
    const [
      usersTotal, usersNew, usersSuspended,
      listingsTotal, active, pending, unmoderated, resolved, byType,
      openReports, paidAgg, paidWeekAgg, failedWeek, pendingReview,
      matchesTotal, matchesConfirmed, paidRejected,
    ] = await Promise.all([
      p.user.count(),
      p.user.count({ where: { createdAt: { gte: weekAgo } } }),
      p.user.count({ where: { status: UserStatus.SUSPENDED } }),
      p.listing.count(),
      p.listing.count({ where: { status: ListingStatus.ACTIVE } }),
      p.listing.count({ where: { status: ListingStatus.PENDING_MODERATION } }),
      p.listing.count({ where: { status: { in: [ListingStatus.ACTIVE, ListingStatus.MATCHED] }, isModerated: false } }),
      p.listing.count({ where: { status: ListingStatus.RESOLVED } }),
      p.listing.groupBy({ by: ['listingType'], _count: { _all: true } }),
      p.report.count({ where: { status: ReportStatus.OPEN } }),
      p.payment.aggregate({ where: { status: PaymentStatus.PAID }, _count: { _all: true }, _sum: { amount: true } }),
      p.payment.aggregate({ where: { status: PaymentStatus.PAID, paidAt: { gte: weekAgo } }, _sum: { amount: true } }),
      p.payment.count({ where: { status: PaymentStatus.FAILED, updatedAt: { gte: weekAgo } } }),
      p.payment.count({ where: { status: PaymentStatus.PROCESSING } }),
      p.listingMatch.count(),
      p.listingMatch.count({ where: { status: 'CONFIRMED' } }),
      p.listing.count({ where: { status: ListingStatus.REJECTED, paidPaymentId: { not: null } } }),
    ]);

    const queues: AdminDashboard['queues'] = { background: this.tasks.stats() };

    return {
      users: { total: usersTotal, newLast7Days: usersNew, suspended: usersSuspended },
      listings: {
        total: listingsTotal,
        active,
        pendingModeration: pending,
        unmoderatedActive: unmoderated,
        resolved,
        byType: {
          LOST: byType.find((b) => b.listingType === 'LOST')?._count._all ?? 0,
          FOUND: byType.find((b) => b.listingType === 'FOUND')?._count._all ?? 0,
        },
      },
      reports: { open: openReports },
      payments: {
        paidCount: paidAgg._count._all,
        paidAmountUzs: paidAgg._sum.amount ?? 0,
        failedLast7Days: failedWeek,
        paidLast7DaysUzs: paidWeekAgg._sum.amount ?? 0,
        pendingReviewCount: pendingReview,
      },
      matches: { total: matchesTotal, confirmed: matchesConfirmed },
      paidRejectedListings: paidRejected,
      queues,
    };
  }

  async analytics(lang: Language): Promise<AdminAnalytics> {
    const since = new Date(Date.now() - 30 * DAY_MS);
    const daily = await this.prisma.$queryRaw<Array<{ date: string; lost: bigint; found: bigint; resolved: bigint; payments: bigint }>>(Prisma.sql`
      WITH days AS (SELECT generate_series(date_trunc('day', ${since}::timestamp), date_trunc('day', now()), interval '1 day')::date AS d)
      SELECT to_char(d, 'YYYY-MM-DD') AS date,
        (SELECT COUNT(*) FROM "Listing" l WHERE l."listingType" = 'LOST' AND l."publishedAt"::date = d) AS lost,
        (SELECT COUNT(*) FROM "Listing" l WHERE l."listingType" = 'FOUND' AND l."publishedAt"::date = d) AS found,
        (SELECT COUNT(*) FROM "Listing" l WHERE l."resolvedAt"::date = d) AS resolved,
        (SELECT COALESCE(SUM(amount), 0) FROM "Payment" p WHERE p.status = 'PAID' AND p."paidAt"::date = d) AS payments
      FROM days ORDER BY d`);

    const [topCategories, topRegions, published, resolvedTotal] = await Promise.all([
      this.prisma.listing.groupBy({ by: ['categoryId'], where: { publishedAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { categoryId: 'desc' } }, take: 8 }),
      this.prisma.listing.groupBy({ by: ['regionId'], where: { publishedAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { regionId: 'desc' } }, take: 8 }),
      this.prisma.listing.count({ where: { publishedAt: { not: null } } }),
      this.prisma.listing.count({ where: { status: ListingStatus.RESOLVED } }),
    ]);
    const [categories, regions] = await Promise.all([
      this.prisma.category.findMany({ where: { id: { in: topCategories.map((c) => c.categoryId) } } }),
      this.prisma.region.findMany({ where: { id: { in: topRegions.map((r) => r.regionId) } } }),
    ]);
    const name = (rows: Array<{ id: string; name: Prisma.JsonValue }>, id: string) =>
      pickLocalized(asLocalized(rows.find((r) => r.id === id)?.name ?? null), lang);

    return {
      daily: daily.map((d) => ({ date: d.date, lost: Number(d.lost), found: Number(d.found), resolved: Number(d.resolved), paymentsUzs: Number(d.payments) })),
      topCategories: topCategories.map((c) => ({ categoryId: c.categoryId, name: name(categories, c.categoryId), count: c._count._all })),
      topRegions: topRegions.map((r) => ({ regionId: r.regionId, name: name(regions, r.regionId), count: r._count._all })),
      resolutionRate: published ? Math.round((resolvedTotal / published) * 1000) / 1000 : 0,
    };
  }
}
