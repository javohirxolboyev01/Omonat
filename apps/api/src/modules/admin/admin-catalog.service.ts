import { Injectable } from '@nestjs/common';
import { ErrorCode, RegionType, type Language } from '@topdim/constants';
import type { AdminCategory, Region } from '@topdim/shared-types';
import type { UpsertCategoryInput, UpsertRegionInput } from '@topdim/validation';
import type { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CategoriesService, toCategoryDto } from '../categories/categories.service';
import { LocationsService, toRegionDto } from '../locations/locations.service';

/** Category and region management. Categories/regions are deactivated, never deleted (listings reference them). */
@Injectable()
export class AdminCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly categories: CategoriesService,
    private readonly locations: LocationsService,
    private readonly audit: AuditService,
  ) {}

  async listCategories(lang: Language): Promise<AdminCategory[]> {
    const [rows, counts] = await Promise.all([
      this.prisma.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { slug: 'asc' }] }),
      this.prisma.listing.groupBy({ by: ['categoryId'], _count: { _all: true } }),
    ]);
    return rows.map((c) => ({ ...toCategoryDto(c, lang), listingsCount: counts.find((x) => x.categoryId === c.id)?._count._all ?? 0 }));
  }

  async upsertCategory(id: string | null, input: UpsertCategoryInput, actorId: string, lang: Language): Promise<AdminCategory> {
    if (input.parentId) {
      if (input.parentId === id) throw AppException.badRequest(ErrorCode.CATEGORY_INVALID, 'A category cannot be its own parent');
      const parent = await this.prisma.category.findUnique({ where: { id: input.parentId } });
      // Two levels only: a parent must be a root category.
      if (!parent || parent.parentId) throw AppException.badRequest(ErrorCode.CATEGORY_INVALID, 'Parent must be a top-level category');
      if (id && (await this.prisma.category.count({ where: { parentId: id } })) > 0) {
        throw AppException.badRequest(ErrorCode.CATEGORY_INVALID, 'A category with subcategories cannot become a subcategory');
      }
    }
    const data = {
      name: input.name as Prisma.InputJsonValue,
      slug: input.slug,
      parentId: input.parentId ?? null,
      icon: input.icon ?? null,
      isActive: input.isActive ?? true,
      isSensitive: input.isSensitive ?? false,
      sortOrder: input.sortOrder ?? 0,
      verificationFields: (input.verificationFields ?? []) as Prisma.InputJsonValue,
    };
    const row = id ? await this.prisma.category.update({ where: { id }, data }) : await this.prisma.category.create({ data });
    await this.categories.invalidate();
    await this.audit.record({ actorId, action: id ? 'category.update' : 'category.create', entityType: 'Category', entityId: row.id, metadata: { slug: row.slug, isActive: row.isActive } });
    const count = await this.prisma.listing.count({ where: { categoryId: row.id } });
    return { ...toCategoryDto(row, lang), listingsCount: count };
  }

  async listRegions(lang: Language): Promise<Region[]> {
    const rows = await this.prisma.region.findMany({ orderBy: [{ sortOrder: 'asc' }, { slug: 'asc' }] });
    return rows.map((r) => toRegionDto(r, lang));
  }

  async upsertRegion(id: string | null, input: UpsertRegionInput, actorId: string, lang: Language): Promise<Region> {
    if (input.type === RegionType.DISTRICT) {
      if (!input.parentId) throw AppException.badRequest(ErrorCode.REGION_INVALID, 'A district needs a parent region');
      const parent = await this.prisma.region.findUnique({ where: { id: input.parentId } });
      if (!parent || parent.parentId) throw AppException.badRequest(ErrorCode.REGION_INVALID, 'Parent must be a region or city');
    } else if (input.parentId) {
      throw AppException.badRequest(ErrorCode.REGION_INVALID, 'Regions and cities are top-level');
    }
    const data = {
      name: input.name as Prisma.InputJsonValue,
      slug: input.slug,
      parentId: input.parentId ?? null,
      type: input.type,
      isActive: input.isActive ?? true,
      sortOrder: input.sortOrder ?? 0,
    };
    const row = id ? await this.prisma.region.update({ where: { id }, data }) : await this.prisma.region.create({ data });
    await this.locations.invalidate();
    await this.audit.record({ actorId, action: id ? 'region.update' : 'region.create', entityType: 'Region', entityId: row.id, metadata: { slug: row.slug, isActive: row.isActive } });
    return toRegionDto(row, lang);
  }
}
