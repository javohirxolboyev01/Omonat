import { HttpStatus, Injectable } from '@nestjs/common';
import { DEFAULT_SETTINGS, ErrorCode, SETTING_KEYS, type SettingKey, type SystemSettings } from '@omonat/constants';
import type { AdminSetting } from '@omonat/shared-types';
import { settingValueSchemas } from '@omonat/validation';
import type { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { CacheService } from '../../infrastructure/cache/cache.service';
import { PrismaService } from '../../database/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const CACHE_KEY = 'settings:all';
const CACHE_TTL = 60;

/** Admin-editable runtime settings with defaults. Business fees are NOT settings (see BUSINESS_RULES). */
@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly audit: AuditService,
  ) {}

  async getAll(): Promise<SystemSettings> {
    return this.cache.wrap(CACHE_KEY, CACHE_TTL, async () => {
      const rows = await this.prisma.systemSetting.findMany();
      const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
      for (const row of rows) {
        const key = row.key as SettingKey;
        if (!SETTING_KEYS.includes(key)) continue;
        const parsed = settingValueSchemas[key].safeParse(row.value);
        if (parsed.success) merged[key] = parsed.data;
      }
      return merged as unknown as SystemSettings;
    });
  }

  async get<K extends SettingKey>(key: K): Promise<SystemSettings[K]> {
    return (await this.getAll())[key];
  }

  async listForAdmin(): Promise<AdminSetting[]> {
    const rows = await this.prisma.systemSetting.findMany();
    const current = await this.getAll();
    return SETTING_KEYS.map((key) => ({
      key,
      value: current[key],
      defaultValue: DEFAULT_SETTINGS[key],
      updatedAt: rows.find((r) => r.key === key)?.updatedAt.toISOString() ?? null,
    }));
  }

  async update(key: string, value: unknown, actorId: string, ip: string | null = null): Promise<AdminSetting> {
    if (!SETTING_KEYS.includes(key as SettingKey)) throw AppException.notFound(ErrorCode.NOT_FOUND, 'Unknown setting');
    const k = key as SettingKey;
    const parsed = settingValueSchemas[k].safeParse(value);
    if (!parsed.success) {
      throw new AppException(ErrorCode.SETTING_INVALID, HttpStatus.BAD_REQUEST, parsed.error.issues[0]?.message ?? 'Invalid value');
    }
    const row = await this.prisma.systemSetting.upsert({
      where: { key: k },
      create: { key: k, value: parsed.data as Prisma.InputJsonValue, updatedById: actorId },
      update: { value: parsed.data as Prisma.InputJsonValue, updatedById: actorId },
    });
    await this.cache.del(CACHE_KEY);
    await this.audit.record({ actorId, action: 'setting.update', entityType: 'SystemSetting', entityId: k, metadata: { value: parsed.data }, ipAddress: ip });
    return { key: k, value: parsed.data, defaultValue: DEFAULT_SETTINGS[k], updatedAt: row.updatedAt.toISOString() };
  }
}
