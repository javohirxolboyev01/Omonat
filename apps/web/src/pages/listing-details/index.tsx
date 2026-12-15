import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ClaimStatus, compactUuid, ErrorCode, ListingType, type Language } from '@omonat/constants';
import { useTranslation } from 'react-i18next';
import { ListingStatusBadge, ListingTypeBadge, useListing, useSimilarListings } from '@/entities/listing';
import { PublicUserCard } from '@/entities/user';
import { FavoriteButton } from '@/features/add-favorites';
import { RewardNote } from '@/features/offer-reward';
import { ReportDialog } from '@/features/report-listing';
import { ClaimForm, ClaimStatusBadge } from '@/features/verify-ownership';
import { ListingStrip } from '@/widgets/listing-feed';
import { errorMessage, isApiError } from '@/shared/api';
import { miniAppLink } from '@/shared/lib/env';
import { formatDate, formatMoney, formatRelative } from '@/shared/lib/format';
import { openTelegramLink, useMainButton } from '@/shared/lib/telegram';
import {
  Button,
  CalendarIcon,
  Card,
  ChatIcon,
  EmptyState,
  ErrorState,
  FlagIcon,
  GiftIcon,
  IconButton,
  MapPinIcon,
  PhoneIcon,
  Section,
  ShareIcon,
  Skeleton,
  formatUzPhone,
} from '@/shared/ui';
import { Gallery } from './ui/Gallery';
import { OwnerPanel } from './ui/OwnerPanel';

export function ListingDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const navigate = useNavigate();
  const { data: listing, isLoading, isError, error, refetch } = useListing(id);
  const similar = useSimilarListings(listing && !listing.isOwner ? id : undefined);
  const [reportOpen, setReportOpen] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);

  const isFound = listing?.type === ListingType.FOUND;
  const canAct = Boolean(listing && !listing.isOwner && (listing.status === 'ACTIVE' || listing.status === 'MATCHED'));
  const hasConversation = Boolean(listing?.viewerConversationId);
  const claimPending = listing?.viewerClaimStatus === ClaimStatus.PENDING;

  const primaryLabel = hasConversation
    ? t('conversations:open')
    : isFound
      ? t('listing:thisIsMine')
      : t('listing:iFoundIt');
  const openChat = () => navigate(hasConversation ? `/conversations/${listing!.viewerConversationId}` : `/listings/${listing!.id}/chat`);
  const primaryAction = () => {
    if (hasConversation || !isFound) openChat();
    else setClaimOpen(true);
  };
  const native = useMainButton({
    text: primaryLabel,
    onClick: primaryAction,
    visible: canAct && !claimPending,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (isError || !listing) {
    if (isApiError(error, ErrorCode.LISTING_NOT_FOUND) || isApiError(error, ErrorCode.NOT_FOUND)) {
      return <EmptyState title={t('listing:notFound')} description={t('listing:notFoundHint')} />;
    }
    return <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />;
  }

  const share = () => {
    const url = miniAppLink(`listing_${compactUuid(listing.id)}`);
    openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(listing.title)}`);
  };
  const place = [listing.district?.name, listing.region.name].filter(Boolean).join(', ');

  return (
    <div className="space-y-4">
      <Gallery media={listing.media} title={listing.title} />

      <div className="space-y-2 px-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <ListingTypeBadge type={listing.type} />
          {listing.status !== 'ACTIVE' ? <ListingStatusBadge status={listing.status} /> : null}
          <span className="text-xs text-hint">{listing.category.name}</span>
        </div>
        <div className="flex items-start gap-1">
          <h1 className="flex-1 text-xl leading-snug font-bold">{listing.title}</h1>
          <FavoriteButton listingId={listing.id} isFavorite={listing.isFavorite} />
          <IconButton label={t('listing:share')} onClick={share}>
            <ShareIcon />
          </IconButton>
        </div>
        {listing.publishedAt ? <p className="text-xs text-hint">{t('listing:published', { when: formatRelative(listing.publishedAt, lang) })}</p> : null}
      </div>

      <Card className="space-y-3">
        <dl className="space-y-2 text-sm">
          <div className="flex gap-2">
            <MapPinIcon size={18} className="shrink-0 text-brand" />
            <div>
              <dt className="sr-only">{t('common:location')}</dt>
              <dd>{place}</dd>
              {listing.addressDescription ? <dd className="text-hint">{listing.addressDescription}</dd> : null}
            </div>
          </div>
          <div className="flex gap-2">
            <CalendarIcon size={18} className="shrink-0 text-brand" />
            <div>
              <dt className="sr-only">{t(`create:eventDate.${listing.type}`)}</dt>
              <dd>
                {t(`listing:eventOn.${listing.type}`, { date: formatDate(listing.eventDate, lang) })}
              </dd>
            </div>
          </div>
        </dl>
        <p className="text-[15px] leading-relaxed whitespace-pre-line">{listing.description}</p>
      </Card>

      {listing.rewardEnabled ? (
        <Card className="space-y-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <GiftIcon size={18} className="text-brand" />
            {t('listing:reward')}: {listing.rewardAmount ? formatMoney(listing.rewardAmount, lang) : t('listing:rewardNegotiable')}
          </h2>
          <RewardNote />
        </Card>
      ) : null}

      <Card className="space-y-3">
        <h2 className="text-sm font-medium text-hint">{t(`listing:postedBy.${listing.type}`)}</h2>
        <PublicUserCard user={listing.author} />
        {canAct ? (
          <Button block variant="outline" leftIcon={<ChatIcon size={18} />} onClick={openChat}>
            {hasConversation ? t('conversations:open') : t('listing:writeInChat')}
          </Button>
        ) : null}
        {listing.contactPhone ? (
          <div className="space-y-2 border-t border-separator pt-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-hint">{t('listing:contactPhone')}</p>
                <p className="font-semibold whitespace-nowrap tabular-nums" translate="no">
                  {formatUzPhone(listing.contactPhone)}
                </p>
              </div>
              {!listing.isOwner ? (
                <a
                  href={`tel:${listing.contactPhone}`}
                  className="pressable inline-flex min-h-11 shrink-0 items-center gap-2 rounded-2xl bg-brand px-4 font-semibold text-white"
                >
                  <PhoneIcon size={18} />
                  {t('listing:call')}
                </a>
              ) : null}
            </div>
            {!listing.isOwner ? <p className="text-xs text-hint">{t('listing:callSafety')}</p> : null}
          </div>
        ) : null}
      </Card>

      {listing.isOwner && listing.ownerView ? <OwnerPanel listing={listing} /> : null}

      {!listing.isOwner ? (
        <div className="space-y-2">
          {listing.viewerClaimStatus ? (
            <div className="flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-sm">
              <span>{t('listing:yourClaim')}</span>
              <ClaimStatusBadge status={listing.viewerClaimStatus} />
            </div>
          ) : null}
          {canAct && !claimPending && !native ? (
            <Button block size="lg" onClick={primaryAction}>
              {primaryLabel}
            </Button>
          ) : null}
          <Button variant="ghost" block leftIcon={<FlagIcon size={18} />} onClick={() => setReportOpen(true)}>
            {t('listing:report')}
          </Button>
        </div>
      ) : null}

      {!listing.isOwner ? (
        <Section title={t('listing:similar')}>
          <ListingStrip
            items={similar.data}
            isLoading={similar.isLoading}
            isError={similar.isError}
            onRetry={() => void similar.refetch()}
          />
        </Section>
      ) : null}

      <p className="px-1 text-center text-xs text-hint">
        <Link to="/help" className="text-link">
          {t('listing:safetyLink')}
        </Link>
      </p>

      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} target={{ listingId: listing.id }} />
      <ClaimForm open={claimOpen} onClose={() => setClaimOpen(false)} listingId={listing.id} fields={listing.verificationFields} />
    </div>
  );
}
