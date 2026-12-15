import { memo } from 'react';
import { Link } from 'react-router';
import type { Language } from '@topdim/constants';
import type { ListingSummary } from '@topdim/shared-types';
import { useTranslation } from 'react-i18next';
import { formatDate, formatRelative } from '@/shared/lib/format';
import { CalendarIcon, ImageWithFallback, MapPinIcon, Skeleton } from '@/shared/ui';
import { ListingStatusBadge, ListingTypeBadge, RewardBadge } from './badges';

/**
 * Public listing card. Renders only fields from ListingSummary, which by contract never
 * contains private details (privateDetails, contact data, exact address).
 */
export const ListingCard = memo(function ListingCard({
  listing,
  layout = 'row',
  showStatus = false,
}: {
  listing: ListingSummary;
  layout?: 'row' | 'tile';
  showStatus?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const place = [listing.district?.name, listing.region.name].filter(Boolean).join(', ');
  const tile = layout === 'tile';

  if (tile) {
    return (
      <Link
        to={`/listings/${listing.id}`}
        className="pressable group block w-[164px] shrink-0 overflow-hidden rounded-3xl border border-separator bg-surface"
        aria-label={`${t(`listing:type.${listing.type}`)}: ${listing.title}`}
      >
        <div className="relative">
          <ImageWithFallback
            src={listing.coverImage?.thumbUrl}
            alt={listing.title}
            width={listing.coverImage?.width ?? undefined}
            height={listing.coverImage?.height ?? undefined}
            className="aspect-square w-full"
          />
          <span className="absolute top-2 left-2 flex gap-1">
            <ListingTypeBadge type={listing.type} />
          </span>
          {listing.rewardEnabled ? (
            <span className="absolute right-2 bottom-2">
              <RewardBadge />
            </span>
          ) : null}
        </div>
        <div className="space-y-1 p-3">
          <h3 className="line-clamp-2 min-h-[2.5em] text-[14px] leading-tight font-semibold">{listing.title}</h3>
          <p className="flex items-center gap-1 truncate text-[12px] text-hint">
            <MapPinIcon size={12} className="shrink-0" />
            <span className="truncate">{place}</span>
          </p>
        </div>
      </Link>
    );
  }

  return (
    <Link
      to={`/listings/${listing.id}`}
      className="group -mx-2 flex gap-3.5 rounded-2xl px-2 py-3.5 transition-colors active:bg-muted"
      aria-label={`${t(`listing:type.${listing.type}`)}: ${listing.title}`}
    >
      <ImageWithFallback
        src={listing.coverImage?.thumbUrl}
        alt={listing.title}
        width={listing.coverImage?.width ?? undefined}
        height={listing.coverImage?.height ?? undefined}
        className="h-[104px] w-[104px] shrink-0 rounded-2xl border border-black/[0.04]"
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="line-clamp-2 text-[16px] leading-snug font-semibold tracking-[-0.01em]">{listing.title}</h3>
        <p className="mt-1 flex min-w-0 items-center gap-1 text-[13px] text-hint">
          <span className="truncate">{place}</span>
          {listing.publishedAt ? (
            <>
              <span aria-hidden>·</span>
              <span className="shrink-0">{formatRelative(listing.publishedAt, lang)}</span>
            </>
          ) : null}
        </p>
        <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[13px] text-hint">
          <CalendarIcon size={13} className="shrink-0" />
          <span className="truncate">{listing.category.name}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{formatDate(listing.eventDate, lang)}</span>
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-1 pt-2">
          <ListingTypeBadge type={listing.type} />
          {listing.rewardEnabled ? <RewardBadge /> : null}
          {showStatus ? <ListingStatusBadge status={listing.status} /> : null}
        </div>
      </div>
    </Link>
  );
});

export function ListingCardSkeleton({ layout = 'row' }: { layout?: 'row' | 'tile' }) {
  if (layout === 'tile') {
    return (
      <div className="w-[164px] shrink-0 overflow-hidden rounded-3xl border border-separator bg-surface">
        <Skeleton className="aspect-square w-full rounded-none" />
        <div className="space-y-2 p-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-3.5 py-3.5">
      <Skeleton className="h-[104px] w-[104px] rounded-2xl" />
      <div className="flex-1 space-y-2 py-1">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-3 w-2/3" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="mt-3 h-4 w-16" />
      </div>
    </div>
  );
}
