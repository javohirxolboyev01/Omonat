import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LISTING_STATUSES, ListingStatus, ListingType, ModerationAction, type Language } from '@topdim/constants';
import type { AdminListing } from '@topdim/shared-types';
import { useTranslation } from 'react-i18next';
import { ListingStatusBadge, ListingTypeBadge } from '@/entities/listing';
import { MediaImage } from '@/entities/media';
import { PaymentStatusBadge } from '@/entities/payment';
import { api, errorMessage, qk } from '@/shared/api';
import { formatDate, formatMoney } from '@/shared/lib/format';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Notice,
  PageHeader,
  PageSpinner,
  Pagination,
  Select,
  ShieldIcon,
  Tabs,
  toast,
} from '@/shared/ui';
import { ReasonDialog } from './shared';

function useModerate() {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: ModerationAction; reason?: string }) =>
      api.admin.moderate(id, { action, reason }),
    onSuccess: (_l, v) => {
      toast.success(t(`admin:moderated.${v.action}`));
      void qc.invalidateQueries({ queryKey: qk.admin.all });
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
}

/** Full moderation view of a listing, including private details and author data. */
export function AdminListingCard({ listing }: { listing: AdminListing }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const moderate = useModerate();
  const [dialog, setDialog] = useState<ModerationAction | null>(null);
  const canDecide =
    listing.status === ListingStatus.PENDING_MODERATION ||
    listing.status === ListingStatus.ACTIVE ||
    listing.status === ListingStatus.MATCHED;
  const pending = listing.status === ListingStatus.PENDING_MODERATION;

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <ListingTypeBadge type={listing.type} />
        <ListingStatusBadge status={listing.status} />
        {!listing.isModerated ? <Badge tone="warning">{t('admin:unmoderated')}</Badge> : null}
        {listing.openReportsCount ? <Badge tone="danger">{t('admin:reportsCount', { count: listing.openReportsCount })}</Badge> : null}
        {listing.paymentStatus ? <PaymentStatusBadge status={listing.paymentStatus} /> : null}
        <span className="ml-auto text-xs text-hint">{formatDate(listing.createdAt, lang, { withTime: true })}</span>
      </div>
      <div>
        <Link to={`/listings/${listing.id}`} className="text-lg font-semibold text-link">
          {listing.title}
        </Link>
        <p className="text-xs text-hint">
          {listing.category.name} · {[listing.district?.name, listing.region.name].filter(Boolean).join(', ')} ·{' '}
          {formatDate(listing.eventDate, lang)}
          {listing.rewardEnabled ? ` · ${t('listing:reward')}: ${listing.rewardAmount ? formatMoney(listing.rewardAmount, lang) : t('listing:rewardNegotiable')}` : ''}
        </p>
      </div>
      {listing.categoryIsSensitive ? (
        <Notice tone="warning" icon={<ShieldIcon size={18} />}>
          {t('admin:sensitiveWarning')}
        </Notice>
      ) : null}
      <p className="text-sm whitespace-pre-line">{listing.description}</p>
      {listing.privateDetails ? (
        <div className="rounded-xl bg-muted p-3 text-sm">
          <p className="text-xs font-medium text-hint">{t('admin:privateDetails')}</p>
          <p className="whitespace-pre-line">{listing.privateDetails}</p>
        </div>
      ) : null}
      {listing.media.length ? (
        <div className="flex gap-2 overflow-x-auto">
          {listing.media.map((m) => (
            <a key={m.id} href={m.url} target="_blank" rel="noreferrer" className="shrink-0">
              <MediaImage media={m} alt={listing.title} className="h-24 w-24 rounded-lg" />
            </a>
          ))}
        </div>
      ) : null}
      <p className="text-xs text-hint">
        {t('admin:author')}: {listing.author.firstName}
        {listing.author.username ? ` (@${listing.author.username})` : ''} · ID {listing.author.telegramId} ·{' '}
        {t(`admin:userStatus.${listing.author.status}`)}
      </p>
      {listing.moderationNote ? <p className="text-xs">{t('listing:moderatorNote')}: {listing.moderationNote}</p> : null}
      {canDecide ? (
        <div className="flex flex-wrap gap-2">
          {pending ? (
            <Button size="sm" loading={moderate.isPending} onClick={() => moderate.mutate({ id: listing.id, action: ModerationAction.APPROVE })}>
              {t('admin:approve')}
            </Button>
          ) : !listing.isModerated ? (
            <Button size="sm" variant="outline" loading={moderate.isPending} onClick={() => moderate.mutate({ id: listing.id, action: ModerationAction.APPROVE })}>
              {t('admin:markReviewed')}
            </Button>
          ) : null}
          <Button size="sm" variant="outline" disabled={moderate.isPending} onClick={() => setDialog(ModerationAction.REQUEST_CHANGES)}>
            {t('admin:requestChanges')}
          </Button>
          <Button size="sm" variant="danger" disabled={moderate.isPending} onClick={() => setDialog(ModerationAction.REJECT)}>
            {t('admin:reject')}
          </Button>
        </div>
      ) : null}
      <ReasonDialog
        open={dialog !== null}
        title={dialog === ModerationAction.REJECT ? t('admin:reject') : t('admin:requestChanges')}
        confirmLabel={t('common:confirm')}
        danger={dialog === ModerationAction.REJECT}
        loading={moderate.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={(reason) =>
          moderate.mutate({ id: listing.id, action: dialog!, reason }, { onSuccess: () => setDialog(null) })
        }
      />
    </Card>
  );
}

function AdminListingList({ params }: { params: Record<string, string | number | boolean | undefined> }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const query = { ...params, page, pageSize: 20 };
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.admin.listings(query),
    queryFn: () => api.admin.listings(query),
    placeholderData: keepPreviousData,
  });
  if (isLoading) return <PageSpinner />;
  if (isError || !data) return <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />;
  if (!data.items.length) return <EmptyState title={t('admin:queueEmpty')} />;
  return (
    <div className="space-y-3">
      <p className="text-sm text-hint">{t('admin:total', { count: data.total })}</p>
      {data.items.map((l) => (
        <AdminListingCard key={l.id} listing={l} />
      ))}
      <Pagination page={data.page} hasMore={data.hasMore} onChange={setPage} />
    </div>
  );
}

export function AdminModerationPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'pending' | 'unmoderated'>('pending');
  return (
    <div className="space-y-4">
      <PageHeader title={t('admin:nav.moderation')} subtitle={t('admin:moderationHint')} />
      <Tabs
        ariaLabel={t('admin:nav.moderation')}
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'pending', label: t('admin:pendingTab') },
          { value: 'unmoderated', label: t('admin:unmoderatedTab') },
        ]}
      />
      <AdminListingList
        key={tab}
        params={tab === 'pending' ? { status: ListingStatus.PENDING_MODERATION } : { status: ListingStatus.ACTIVE, unmoderated: true }}
      />
    </div>
  );
}

export function AdminListingsPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const debouncedQ = useDebouncedValue(q, 400);
  return (
    <div className="space-y-4">
      <PageHeader title={t('admin:nav.listings')} />
      <div className="grid gap-2 sm:grid-cols-3">
        <Input placeholder={t('admin:searchListings')} aria-label={t('admin:searchListings')} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label={t('search:status')} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{t('admin:anyStatus')}</option>
          {LISTING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`listing:status.${s}`)}
            </option>
          ))}
        </Select>
        <Select aria-label={t('search:type')} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">{t('admin:anyType')}</option>
          {[ListingType.LOST, ListingType.FOUND].map((s) => (
            <option key={s} value={s}>
              {t(`listing:type.${s}`)}
            </option>
          ))}
        </Select>
      </div>
      <AdminListingList
        key={`${status}-${type}-${debouncedQ}`}
        params={{ status: status || undefined, type: type || undefined, q: debouncedQ.trim() || undefined }}
      />
    </div>
  );
}
