import { ListingType } from '@topdim/constants';
import { useTranslation } from 'react-i18next';
import { useInfiniteListings } from '@/entities/listing';
import { ListingFeed } from '@/widgets/listing-feed';
import { PageHeader } from '@/shared/ui';

/** Shared by /lost and /found. */
export function TypeFeedPage({ type }: { type: ListingType }) {
  const { t } = useTranslation();
  const query = useInfiniteListings({ type, sort: 'newest', pageSize: 20 });
  return (
    <div className="space-y-4">
      <PageHeader title={t(`listing:feedTitle.${type}`)} subtitle={t(`listing:feedSubtitle.${type}`)} />
      <ListingFeed query={query} />
    </div>
  );
}

export function LostPage() {
  return <TypeFeedPage type={ListingType.LOST} />;
}
