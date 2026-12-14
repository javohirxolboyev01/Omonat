import { Injectable } from '@nestjs/common';
import { pickLocalized, type Language } from '@topdim/constants';
import type { Category, VerificationField } from '@topdim/shared-types';
import type { Category as DbCategory, Prisma } from '@prisma/client';
import { CacheService } from '../../infrastructure/cache/cache.service';
import { asLocalized } from '../../database/prisma/mappers';
import { PrismaService } from '../../database/prisma/prisma.service';

export const CATEGORIES_CACHE_KEY = 'categories:all';

export function parseVerificationFields(value: Prisma.JsonValue): VerificationField[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (f): f is { key: string; label: Prisma.JsonObject } =>
      !!f && typeof f === 'object' && !Array.isArray(f) && typeof (f as Record<string, unknown>).key === 'string',
  ).map((f) => ({ key: f.key, label: asLocalized(f.label) }));
}

export function toCategoryDto(c: DbCategory, lang: Language): Category {
  const names = asLocalized(c.name);
  return {
    id: c.id,
    slug: c.slug,
    name: pickLocalized(names, lang),
    names,
    parentId: c.parentId,
    icon: c.icon,
    sortOrder: c.sortOrder,
    isActive: c.isActive,
    isSensitive: c.isSensitive,
    verificationFields: parseVerificationFields(c.verificationFields),
  };
}

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  private loadAll(): Promise<DbCategory[]> {
    return this.cache.wrap(CATEGORIES_CACHE_KEY, 300, () =>
      this.prisma.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { slug: 'asc' }] }),
    );
  }

  /** Active categories as a two-level tree, localized. */
  async tree(lang: Language): Promise<Category[]> {
    const all = (await this.loadAll()).filter((c) => c.isActive);
    const dtos = all.map((c) => toCategoryDto(c, lang));
    const roots = dtos.filter((c) => !c.parentId);
    for (const root of roots) root.children = dtos.filter((c) => c.parentId === root.id);
    return roots;
  }

  async findActive(id: string): Promise<DbCategory | null> {
    const c = (await this.loadAll()).find((x) => x.id === id);
    return c && c.isActive ? c : null;
  }

  async findById(id: string): Promise<DbCategory | null> {
    return (await this.loadAll()).find((x) => x.id === id) ?? null;
  }

  invalidate(): Promise<void> {
    return this.cache.del(CATEGORIES_CACHE_KEY);
  }
}
