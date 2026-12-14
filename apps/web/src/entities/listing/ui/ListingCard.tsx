import { memo } from 'react';
import { Link } from 'react-router';
import type { Language } from '@topdim/constants';
import type { ListingSummary } from '@topdim/shared-types';
import { useTranslation } from 'react-i18next';
import { formatDate, formatRelative } from '@/shared/lib/format';
import { cn } from '@/shared/lib/cn';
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

  return (
    <Link
      to={`/listings/${listing.id}`}
      className={cn(
        'group block overflow-hidden rounded-2xl bg-surface transition hover:shadow-md focus-visible:shadow-md',
        tile ? 'w-44 shrink-0' : 'flex gap-3 p-2.5',
      )}
      aria-label={`${t(`listing:type.${listing.type}`)}: ${listing.title}`}
    >
      <ImageWithFallback
        src={listing.coverImage?.thumbUrl}
        alt={listing.title}
        width={listing.coverImage?.width ?? undefined}
        height={listing.coverImage?.height ?? undefined}
        className={cn(tile ? 'aspect-[4/3] w-full' : 'h-24 w-24 shrink-0 rounded-xl')}
      />
      <div className={cn('min-w-0 flex-1', tile && 'p-2.5')}>
        <div className="mb-1 flex flex-wrap items-center gap-1">
          <ListingTypeBadge type={listing.type} />
          {listing.rewardEnabled ? <RewardBadge /> : null}
          {showStatus ? <ListingStatusBadge status={listing.status} /> : null}
        </div>
        <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold">{listing.title}</h3>
        <p className="truncate text-xs text-hint">{listing.category.name}</p>
        <div className="mt-1 space-y-0.5 text-xs text-hint">
          <p className="flex items-center gap-1 truncate">
            <MapPinIcon size={13} className="shrink-0" />
            <span className="truncate">{place}</span>
          </p>
          {!tile ? (
            <p className="flex items-center gap-1">
              <CalendarIcon size={13} className="shrink-0" />
              <span>{formatDate(listing.eventDate, lang)}</span>
              {listing.publishedAt ? (
                <span className="ml-auto">{formatRelative(listing.publishedAt, lang)}</span>
              ) : null}
            </p>
          ) : null}
        </div>
      </div>
    </Link>
  );
});

export function ListingCardSkeleton({ layout = 'row' }: { layout?: 'row' | 'tile' }) {
  if (layout === 'tile') {
    return (
      <div className="w-44 shrink-0 overflow-hidden rounded-2xl bg-surface">
        <Skeleton className="aspect-[4/3] w-full rounded-none" />
        <div className="space-y-2 p-2.5">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-full" />
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-3 rounded-2xl bg-surface p-2.5">
      <Skeleton className="h-24 w-24 rounded-xl" />
      <div className="flex-1 space-y-2 py-1">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  );
}
