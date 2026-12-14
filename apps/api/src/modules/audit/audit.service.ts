import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService, type Tx } from '../../database/prisma/prisma.service';

export interface AuditEntry {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  /** Must never contain tokens, secrets or unnecessary personal data. */
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

const FORBIDDEN_KEYS = /token|secret|password|initdata|hash|phone/i;

function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, FORBIDDEN_KEYS.test(k) ? '[redacted]' : scrub(v)]),
    );
  }
  return value;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Records an audit entry. Pass `tx` to make it part of the business transaction. */
  async record(entry: AuditEntry, tx?: Tx): Promise<void> {
    const db = tx ?? this.prisma;
    try {
      await db.auditLog.create({
        data: {
          actorId: entry.actorId,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          metadata: entry.metadata ? (scrub(entry.metadata) as Prisma.InputJsonValue) : undefined,
          ipAddress: entry.ipAddress ?? null,
        },
      });
    } catch (e) {
      if (tx) throw e;
      this.logger.error(`Failed to write audit log ${entry.action}: ${(e as Error).message}`);
    }
  }
}
