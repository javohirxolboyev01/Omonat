import { Injectable } from '@nestjs/common';
import { ErrorCode, pickLocalized, PolicyApprovalStatus, type Language } from '@topdim/constants';
import type { AdminPolicy, PolicyDocument } from '@topdim/shared-types';
import type { PolicyApprovalInput, UpsertPolicyInput } from '@topdim/validation';
import type { Policy, Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { asLocalized } from '../../database/prisma/mappers';
import { PrismaService } from '../../database/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

/**
 * Versioned policy documents (terms, privacy, luqata/found-property etiquette, ...).
 * Religious policies must be reviewed by qualified Hanafi scholars: the system never marks them
 * APPROVED by itself, and the approval status is always shown to users and admins.
 * Versions in DRAFT or CHANGES_REQUESTED are never shown publicly.
 */
const PUBLIC_STATUSES: PolicyApprovalStatus[] = [
  PolicyApprovalStatus.APPROVED,
  PolicyApprovalStatus.PRODUCT_APPROVED,
  PolicyApprovalStatus.PENDING_SCHOLAR_REVIEW,
];

@Injectable()
export class PoliciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listPublic(lang: Language): Promise<PolicyDocument[]> {
    const rows = await this.prisma.policy.findMany({
      where: { approvalStatus: { in: PUBLIC_STATUSES } },
      orderBy: [{ key: 'asc' }, { version: 'desc' }],
    });
    const latest = new Map<string, Policy>();
    for (const r of rows) {
      const current = latest.get(r.key);
      // Prefer the newest approved version over a newer one still under review.
      if (!current || (isApproved(r) && !isApproved(current))) latest.set(r.key, r);
    }
    return [...latest.values()].map((p) => toDocument(p, lang));
  }

  async getPublic(key: string, lang: Language): Promise<PolicyDocument> {
    const doc = (await this.listPublic(lang)).find((p) => p.key === key);
    if (!doc) throw AppException.notFound(ErrorCode.POLICY_NOT_FOUND);
    return doc;
  }

  async listAdmin(lang: Language): Promise<AdminPolicy[]> {
    const rows = await this.prisma.policy.findMany({ orderBy: [{ key: 'asc' }, { version: 'desc' }] });
    return rows.map((p) => toAdmin(p, lang));
  }

  /** Every edit is a new version in DRAFT; nothing is overwritten. */
  async createVersion(input: UpsertPolicyInput, actorId: string, lang: Language): Promise<AdminPolicy> {
    const last = await this.prisma.policy.findFirst({ where: { key: input.key }, orderBy: { version: 'desc' } });
    const policy = await this.prisma.policy.create({
      data: {
        key: input.key,
        title: input.title as Prisma.InputJsonValue,
        content: input.content as Prisma.InputJsonValue,
        isReligious: input.isReligious,
        version: (last?.version ?? 0) + 1,
        approvalStatus: PolicyApprovalStatus.DRAFT,
        effectiveAt: input.effectiveAt ? new Date(input.effectiveAt) : null,
        createdById: actorId,
      },
    });
    await this.audit.record({ actorId, action: 'policy.create_version', entityType: 'Policy', entityId: policy.id, metadata: { key: policy.key, version: policy.version } });
    return toAdmin(policy, lang);
  }

  async setApproval(id: string, input: PolicyApprovalInput, actorId: string, lang: Language): Promise<AdminPolicy> {
    const policy = await this.prisma.policy.findUnique({ where: { id } });
    if (!policy) throw AppException.notFound(ErrorCode.POLICY_NOT_FOUND);
    if (input.approvalStatus === PolicyApprovalStatus.PRODUCT_APPROVED && policy.isReligious) {
      throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Religious policies require scholarly approval', { approvalStatus: 'validation:scholarApprovalRequired' });
    }
    const approved = input.approvalStatus === PolicyApprovalStatus.APPROVED || input.approvalStatus === PolicyApprovalStatus.PRODUCT_APPROVED;
    const updated = await this.prisma.policy.update({
      where: { id },
      data: {
        approvalStatus: input.approvalStatus,
        approvedBy: approved ? (input.approvedBy ?? null) : null,
        approvedAt: approved ? new Date() : null,
        reviewNotes: input.reviewNotes ?? policy.reviewNotes,
      },
    });
    await this.audit.record({
      actorId,
      action: 'policy.set_approval',
      entityType: 'Policy',
      entityId: id,
      metadata: { key: policy.key, version: policy.version, approvalStatus: input.approvalStatus, approvedBy: input.approvedBy },
    });
    return toAdmin(updated, lang);
  }
}

function isApproved(p: Policy): boolean {
  return p.approvalStatus === PolicyApprovalStatus.APPROVED || p.approvalStatus === PolicyApprovalStatus.PRODUCT_APPROVED;
}

function toDocument(p: Policy, lang: Language): PolicyDocument {
  return {
    key: p.key,
    title: pickLocalized(asLocalized(p.title), lang),
    content: pickLocalized(asLocalized(p.content), lang),
    version: p.version,
    isReligious: p.isReligious,
    approvalStatus: p.approvalStatus,
    approvedBy: p.approvedBy,
    approvedAt: p.approvedAt?.toISOString() ?? null,
    effectiveAt: p.effectiveAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
  };
}

function toAdmin(p: Policy, lang: Language): AdminPolicy {
  return { ...toDocument(p, lang), id: p.id, titles: asLocalized(p.title), contents: asLocalized(p.content), reviewNotes: p.reviewNotes };
}
