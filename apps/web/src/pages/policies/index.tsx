import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { PolicyApprovalStatus, type Language } from '@omonat/constants';
import type { PolicyDocument } from '@omonat/shared-types';
import { useTranslation } from 'react-i18next';
import { api, errorMessage, qk } from '@/shared/api';
import { formatDate } from '@/shared/lib/format';
import { Badge, Card, ChevronRightIcon, DocumentIcon, EmptyState, ErrorState, Notice, PageHeader, PageSpinner } from '@/shared/ui';

/**
 * Religious policies are shown as approved ONLY when an administrator recorded real approval
 * by qualified scholars (approvalStatus = APPROVED). Otherwise a clear notice is displayed.
 */
export function PolicyApprovalBadge({ policy }: { policy: Pick<PolicyDocument, 'approvalStatus' | 'isReligious'> }) {
  const { t } = useTranslation();
  const approved =
    policy.approvalStatus === PolicyApprovalStatus.APPROVED ||
    (!policy.isReligious && policy.approvalStatus === PolicyApprovalStatus.PRODUCT_APPROVED);
  return <Badge tone={approved ? 'success' : 'warning'}>{t(`help:approval.${policy.approvalStatus}`)}</Badge>;
}

export function PoliciesPage() {
  const { t } = useTranslation();
  const { i18n } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [...qk.policies, i18n.language],
    queryFn: () => api.policies.list(),
  });
  return (
    <div className="space-y-4">
      <PageHeader title={t('help:policies')} />
      {isLoading ? (
        <PageSpinner />
      ) : isError ? (
        <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />
      ) : !data?.length ? (
        <EmptyState icon={<DocumentIcon />} title={t('help:noPolicies')} />
      ) : (
        <ul className="divide-y divide-separator overflow-hidden rounded-2xl bg-surface">
          {data.map((p) => (
            <li key={p.key}>
              <Link to={`/policies/${p.key}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted">
                <DocumentIcon className="shrink-0 text-brand" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.title}</span>
                  <span className="mt-1 block">
                    <PolicyApprovalBadge policy={p} />
                  </span>
                </span>
                <ChevronRightIcon size={18} className="text-hint" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PolicyPage() {
  const { key = '' } = useParams<{ key: string }>();
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [...qk.policy(key), i18n.language],
    queryFn: () => api.policies.byKey(key),
  });
  if (isLoading) return <PageSpinner />;
  if (isError || !data) return <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />;
  const awaitingScholars = data.isReligious && data.approvalStatus !== PolicyApprovalStatus.APPROVED;
  return (
    <div className="space-y-4">
      <PageHeader title={data.title} subtitle={t('help:version', { version: data.version })} />
      <PolicyApprovalBadge policy={data} />
      {awaitingScholars ? <Notice tone="warning">{t('help:awaitingScholars')}</Notice> : null}
      {data.isReligious && data.approvalStatus === PolicyApprovalStatus.APPROVED && data.approvedBy ? (
        <Notice tone="success">
          {t('help:approvedBy', { names: data.approvedBy, date: data.approvedAt ? formatDate(data.approvedAt, lang) : '' })}
        </Notice>
      ) : null}
      <Card>
        <div className="text-[15px] leading-relaxed whitespace-pre-line">{data.content}</div>
      </Card>
      <p className="px-1 text-xs text-hint">
        {t('help:updatedAt', { date: formatDate(data.updatedAt, lang) })}
        {data.effectiveAt ? ` · ${t('help:effectiveAt', { date: formatDate(data.effectiveAt, lang) })}` : ''}
      </p>
    </div>
  );
}
