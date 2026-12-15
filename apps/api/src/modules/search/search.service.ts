import { Injectable } from '@nestjs/common';
import { LIMITS, PUBLIC_LISTING_STATUSES, type Language } from '@omonat/constants';
import type { ListingSummary, Paginated, SearchSuggestion } from '@omonat/shared-types';
import type { SearchListingsQuery } from '@omonat/validation';
import { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { parseDateOnly } from '../../common/utils/dates';
import { paginated, toSkipTake } from '../../common/utils/pagination';
import { normalizeSearchText } from '../../common/utils/text';
import { PrismaService } from '../../database/prisma/prisma.service';
import { CategoriesService } from '../categories/categories.service';
import { ListingQueryService } from '../listings/listing-query.service';

/** Minimum word similarity (pg_trgm) for fuzzy matches such as typos ("samsng" → "samsung"). */
const FUZZY_THRESHOLD = 0.45;

/**
 * Listing search over PostgreSQL:
 *  - every query token must match the normalized searchText either as a substring (ILIKE, served by
 *    the trigram GIN index) or fuzzily (word_similarity);
 *  - relevance = pg_trgm word similarity + full-text rank ('simple' config: Uzbek has no stemmer);
 *  - all filters are parameterized (Prisma.sql), never string-concatenated.
 */
@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly listings: ListingQueryService,
    private readonly categories: CategoriesService,
  ) {}

  async search(query: SearchListingsQuery, viewer: AuthenticatedUser | undefined, lang: Language): Promise<Paginated<ListingSummary>> {
    const normalized = query.q ? normalizeSearchText(query.q).slice(0, LIMITS.SEARCH_QUERY_MAX) : '';
    const tokens = normalized.split(' ').filter((t) => t.length >= 2).slice(0, 6);
    const where = await this.buildWhere(query, tokens);
    const sort = query.sort ?? (tokens.length ? 'relevance' : 'newest');

    const orderBy =
      sort === 'relevance' && tokens.length
        ? Prisma.sql`(word_similarity(${normalized}, l."searchText") + ts_rank(to_tsvector('simple', l."searchText"), plainto_tsquery('simple', ${normalized}))) DESC, l."publishedAt" DESC NULLS LAST`
        : sort === 'eventDate'
          ? Prisma.sql`l."eventDate" DESC, l."publishedAt" DESC NULLS LAST`
          : Prisma.sql`l."publishedAt" DESC NULLS LAST, l."createdAt" DESC`;

    const { skip, take } = toSkipTake(query);
    const [rows, countRows] = await Promise.all([
      this.prisma.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT l.id FROM "Listing" l LEFT JOIN "Category" c ON c.id = l."categoryId" WHERE ${where} ORDER BY ${orderBy} LIMIT ${take} OFFSET ${skip}`,
      ),
      this.prisma.$queryRaw<Array<{ count: bigint }>>(
        Prisma.sql`SELECT COUNT(*)::bigint AS count FROM "Listing" l LEFT JOIN "Category" c ON c.id = l."categoryId" WHERE ${where}`,
      ),
    ]);
    const items = await this.listings.summariesByIds(rows.map((r) => r.id), viewer, lang);
    return paginated(items, Number(countRows[0]?.count ?? 0), query);
  }

  /** Autocomplete: matching categories plus titles of public listings. */
  async suggestions(q: string, lang: Language): Promise<SearchSuggestion[]> {
    const normalized = normalizeSearchText(q);
    if (normalized.length < 2) return [];
    const categories = await this.categories.tree(lang);
    const flat = categories.flatMap((c) => [c, ...(c.children ?? [])]);
    const categoryHits: SearchSuggestion[] = flat
      .filter((c) => Object.values(c.names).some((n) => !!n && normalizeSearchText(n).includes(normalized)))
      .slice(0, 3)
      .map((c) => ({ text: c.name, categoryId: c.id }));

    const titles = await this.prisma.$queryRaw<Array<{ title: string }>>(Prisma.sql`
      SELECT DISTINCT ON (lower(l.title)) l.title
      FROM "Listing" l
      WHERE l.status::text IN (${Prisma.join(PUBLIC_LISTING_STATUSES as string[])})
        AND l."searchText" ILIKE ${`%${escapeLike(normalized)}%`}
      ORDER BY lower(l.title), l."publishedAt" DESC NULLS LAST
      LIMIT 8`);
    return [...categoryHits, ...titles.map((t) => ({ text: t.title, categoryId: null }))].slice(0, 10);
  }

  /** Public listings of the same type and category, most textually similar first. */
  async similar(listingId: string, viewer: AuthenticatedUser | undefined, lang: Language): Promise<ListingSummary[]> {
    const base = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true, listingType: true, categoryId: true, regionId: true, searchText: true, status: true },
    });
    if (!base || !this.listings.isPublicStatus(base.status)) return [];
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT l.id FROM "Listing" l
      WHERE l.id <> ${base.id}::uuid
        AND l.status = 'ACTIVE'
        AND l."listingType"::text = ${base.listingType}
        AND l."categoryId" = ${base.categoryId}::uuid
      ORDER BY (l."regionId" = ${base.regionId}::uuid) DESC, similarity(l."searchText", ${base.searchText}) DESC, l."publishedAt" DESC NULLS LAST
      LIMIT 6`);
    return this.listings.summariesByIds(rows.map((r) => r.id), viewer, lang);
  }

  private async buildWhere(query: SearchListingsQuery, tokens: string[]): Promise<Prisma.Sql> {
    const conditions: Prisma.Sql[] = [];
    const statuses = query.status ? [query.status] : (PUBLIC_LISTING_STATUSES as string[]);
    conditions.push(Prisma.sql`l.status::text IN (${Prisma.join(statuses)})`);

    if (query.type) conditions.push(Prisma.sql`l."listingType"::text = ${query.type}`);
    if (query.categoryId) {
      // A parent category also matches its subcategories.
      conditions.push(Prisma.sql`(l."categoryId" = ${query.categoryId}::uuid OR c."parentId" = ${query.categoryId}::uuid)`);
    }
    if (query.regionId) conditions.push(Prisma.sql`l."regionId" = ${query.regionId}::uuid`);
    if (query.districtId) conditions.push(Prisma.sql`l."districtId" = ${query.districtId}::uuid`);
    if (query.dateFrom) conditions.push(Prisma.sql`l."eventDate" >= ${parseDateOnly(query.dateFrom)}`);
    if (query.dateTo) conditions.push(Prisma.sql`l."eventDate" <= ${parseDateOnly(query.dateTo)}`);
    if (query.hasReward !== undefined) conditions.push(Prisma.sql`l."rewardEnabled" = ${query.hasReward}`);

    for (const token of tokens) {
      conditions.push(
        Prisma.sql`(l."searchText" ILIKE ${`%${escapeLike(token)}%`} OR word_similarity(${token}, l."searchText") >= ${FUZZY_THRESHOLD})`,
      );
    }
    return Prisma.join(conditions, ' AND ');
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (m) => `\\${m}`);
}
