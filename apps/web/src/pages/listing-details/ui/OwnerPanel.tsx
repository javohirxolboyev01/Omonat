import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ListingStatus, ListingType, type Language } from '@topdim/constants';
import type { ListingDetails, ListingOwnerAction } from '@topdim/shared-types';
import { useTranslation } from 'react-i18next';
import { ListingStatusBadge, useListingAction } from '@/entities/listing';
import { PaymentStatusBadge } from '@/entities/payment';
import { ClaimsReview } from '@/features/verify-ownership';
import { MatchesList } from '@/features/view-matches';
import { api, errorMessage, qk } from '@/shared/api';
import { formatDate, formatMoney } from '@/shared/lib/format';
import { confirmDialog, haptic } from '@/shared/lib/telegram';
import { Button, Card, ConfirmDialog, Notice, Section, ShieldIcon, Tabs, toast } from '@/shared/ui';

type PanelTab = 'matches' | 'claims' | 'history' | 'payments';

/** Everything the author can see and do with their own listing. */
export function OwnerPanel({ listing }: { listing: ListingDetails }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const navigate = useNavigate();
  const owner = listing.ownerView!;
  const actions = useListingAction(listing.id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isFound = listing.type === ListingType.FOUND;
  const [tab, setTab] = useState<PanelTab>(isFound && owner.pendingClaimsCount > 0 ? 'claims' : 'matches');
  const has = (a: ListingOwnerAction) => owner.allowedActions.includes(a);

  const run = async (
    key: 'submit' | 'markMatched' | 'unmatch' | 'resolve' | 'renew' | 'archive',
    confirmKey?: string,
  ) => {
    if (confirmKey && !(await confirmDialog(t(confirmKey)))) return;
    actions[key].mutate(undefined, {
      onSuccess: (l) => {
        haptic.success();
        toast.success(t(`listing:actionDone.${key}`));
        if (key === 'submit' && l && l.status === ListingStatus.PENDING_PAYMENT) navigate(`/listings/${listing.id}/pay`);
      },
      onError: (e) => toast.error(errorMessage(e, t)),
    });
  };

  const busy = Object.values(actions).some((m) => m.isPending);

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">{t('listing:yourListing')}</h2>
          <ListingStatusBadge status={listing.status} />
        </div>
        <p className="text-sm text-hint">{t(`listing:statusHelp.${listing.status}`)}</p>
        {owner.moderationNote ? (
          <Notice tone={listing.status === ListingStatus.REJECTED ? 'danger' : 'warning'}>
            <strong>{t('listing:moderatorNote')}:</strong> {owner.moderationNote}
          </Notice>
        ) : null}
        {listing.expiresAt && listing.status === ListingStatus.ACTIVE ? (
          <p className="text-xs text-hint">{t('listing:expiresOn', { date: formatDate(listing.expiresAt, lang) })}</p>
        ) : null}
        {owner.paymentRequired ? (
          <Notice tone="warning">
            {t('listing:paymentRequiredNote', { amount: formatMoney(owner.publicationFeeUzs, lang) })}
          </Notice>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          {has('pay') ? (
            <Button className="col-span-2" onClick={() => navigate(`/listings/${listing.id}/pay`)}>
              {t('listing:actions.pay', { amount: formatMoney(owner.publicationFeeUzs, lang) })}
            </Button>
          ) : null}
          {has('submit') ? (
            <Button className="col-span-2" loading={actions.submit.isPending} onClick={() => void run('submit')}>
              {t('listing:actions.submit')}
            </Button>
          ) : null}
          {has('edit') ? (
            <Button variant="outline" disabled={busy} onClick={() => navigate(`/listings/${listing.id}/edit`)}>
              {t('listing:actions.edit')}
            </Button>
          ) : null}
          {has('markMatched') ? (
            <Button variant="outline" disabled={busy} onClick={() => void run('markMatched')}>
              {t('listing:actions.markMatched')}
            </Button>
          ) : null}
          {has('unmatch') ? (
            <Button variant="outline" disabled={busy} onClick={() => void run('unmatch', 'listing:confirm.unmatch')}>
              {t('listing:actions.unmatch')}
            </Button>
          ) : null}
          {has('resolve') ? (
            <Button disabled={busy} onClick={() => void run('resolve', `listing:confirm.resolve.${listing.type}`)}>
              {t(`listing:actions.resolve.${listing.type}`)}
            </Button>
          ) : null}
          {has('renew') ? (
            <Button variant="outline" disabled={busy} onClick={() => void run('renew')}>
              {t('listing:actions.renew')}
            </Button>
          ) : null}
          {has('archive') ? (
            <Button variant="ghost" disabled={busy} onClick={() => void run('archive', 'listing:confirm.archive')}>
              {t('listing:actions.archive')}
            </Button>
          ) : null}
          {has('delete') ? (
            <Button variant="danger" disabled={busy} onClick={() => setConfirmDelete(true)}>
              {t('listing:actions.delete')}
            </Button>
          ) : null}
        </div>
      </Card>

      {listing.privateDetails ? (
        <Card className="space-y-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <ShieldIcon size={18} className="text-brand" />
            {t('create:privateDetails')}
          </h2>
          <p className="text-sm whitespace-pre-line">{listing.privateDetails}</p>
          <p className="text-xs text-hint">{t('listing:privateOnlyYou')}</p>
        </Card>
      ) : null}

      <Section>
        <Tabs<PanelTab>
          ariaLabel={t('listing:yourListing')}
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'matches', label: t('matching:title'), count: owner.matchesCount },
            ...(isFound ? [{ value: 'claims' as const, label: t('listing:claims'), count: owner.pendingClaimsCount }] : []),
            { value: 'history', label: t('listing:history') },
            ...(listing.type === ListingType.LOST ? [{ value: 'payments' as const, label: t('payments:title') }] : []),
          ]}
        />
        {tab === 'matches' ? <MatchesList listingId={listing.id} /> : null}
        {tab === 'claims' ? <ClaimsReview listingId={listing.id} fields={listing.verificationFields} /> : null}
        {tab === 'history' ? <StatusHistory listing={listing} /> : null}
        {tab === 'payments' ? <ListingPayments listingId={listing.id} /> : null}
      </Section>

      <ConfirmDialog
        open={confirmDelete}
        danger
        title={t('listing:confirm.deleteTitle')}
        message={t('listing:confirm.delete')}
        confirmLabel={t('listing:actions.delete')}
        cancelLabel={t('common:cancel')}
        loading={actions.remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() =>
          actions.remove.mutate(undefined, {
            onSuccess: () => {
              toast.success(t('listing:actionDone.delete'));
              navigate('/my-listings', { replace: true });
            },
            onError: (e) => toast.error(errorMessage(e, t)),
          })
        }
      />
    </div>
  );
}

function StatusHistory({ listing }: { listing: ListingDetails }) {
  const { t, i18n } = useTranslation();
  const events = listing.ownerView?.statusHistory ?? [];
  if (!events.length) return <p className="text-sm text-hint">{t('listing:noHistory')}</p>;
  return (
    <ol className="relative space-y-4 border-l border-separator pl-4">
      {[...events].reverse().map((e, i) => (
        <li key={`${e.createdAt}-${i}`} className="relative">
          <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full bg-brand" aria-hidden="true" />
          <p className="text-sm font-medium">{t(`listing:status.${e.toStatus}`)}</p>
          {e.reason ? <p className="text-sm text-hint">{e.reason}</p> : null}
          <p className="text-xs text-hint">{formatDate(e.createdAt, i18n.language as Language, { withTime: true })}</p>
        </li>
      ))}
    </ol>
  );
}

function ListingPayments({ listingId }: { listingId: string }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const { data, isLoading } = useQuery({ queryKey: qk.listings.payments(listingId), queryFn: () => api.listings.payments(listingId) });
  if (isLoading) return null;
  if (!data?.length) return <p className="text-sm text-hint">{t('payments:none')}</p>;
  return (
    <ul className="divide-y divide-separator rounded-2xl bg-surface">
      {data.map((p) => (
        <li key={p.id} className="flex items-center justify-between gap-2 px-4 py-3">
          <div>
            <p className="text-sm font-medium">{formatMoney(p.amount, lang)}</p>
            <p className="text-xs text-hint">
              {t(`payments:providers.${p.provider}`)} · {formatDate(p.createdAt, lang, { withTime: true })}
            </p>
          </div>
          <PaymentStatusBadge status={p.status} />
        </li>
      ))}
    </ul>
  );
}
