import { Injectable } from '@nestjs/common';
import { pickLocalized, RegionType, type Language } from '@omonat/constants';
import type { Region } from '@omonat/shared-types';
import type { Region as DbRegion } from '@prisma/client';
import { CacheService } from '../../infrastructure/cache/cache.service';
import { asLocalized } from '../../database/prisma/mappers';
import { PrismaService } from '../../database/prisma/prisma.service';

export const REGIONS_CACHE_KEY = 'regions:all';

export function toRegionDto(r: DbRegion, lang: Language): Region {
  const names = asLocalized(r.name);
  return {
    id: r.id,
    slug: r.slug,
    name: pickLocalized(names, lang),
    names,
    parentId: r.parentId,
    type: r.type,
    sortOrder: r.sortOrder,
    isActive: r.isActive,
  };
}

/** Uzbekistan regions (viloyatlar), cities and districts (tumanlar). */
@Injectable()
export class LocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  private loadAll(): Promise<DbRegion[]> {
    return this.cache.wrap(REGIONS_CACHE_KEY, 300, () =>
      this.prisma.region.findMany({ orderBy: [{ sortOrder: 'asc' }, { slug: 'asc' }] }),
    );
  }

  /** Flat list of active regions and districts (clients build the hierarchy via parentId). */
  async list(lang: Language): Promise<Region[]> {
    return (await this.loadAll()).filter((r) => r.isActive).map((r) => toRegionDto(r, lang));
  }

  async findById(id: string): Promise<DbRegion | null> {
    return (await this.loadAll()).find((r) => r.id === id) ?? null;
  }

  /**
   * Validates a region/district pair: region must be an active top-level REGION or CITY,
   * district (optional) must be an active child of it.
   */
  async validatePair(regionId: string, districtId: string | null | undefined): Promise<boolean> {
    const all = await this.loadAll();
    const region = all.find((r) => r.id === regionId && r.isActive && r.parentId === null);
    if (!region || region.type === RegionType.DISTRICT) return false;
    if (!districtId) return true;
    return all.some((d) => d.id === districtId && d.isActive && d.parentId === region.id);
  }

  invalidate(): Promise<void> {
    return this.cache.del(REGIONS_CACHE_KEY);
  }
}
