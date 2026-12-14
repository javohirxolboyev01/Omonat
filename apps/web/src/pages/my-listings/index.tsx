import { useState } from 'react';
import { Link } from 'react-router';
import { ListingStatus } from '@topdim/constants';
import { useTranslation } from 'react-i18next';
import { useMyListings } from '@/entities/listing';
import { ListingFeed } from '@/widgets/listing-feed';
import { Button, EmptyState, ListIcon, PageHeader, Tabs } from '@/shared/ui';

type Tab = 'all' | 'ACTIVE' | 'PENDING' | 'MATCHED' | 'RESOLVED' | 'EXPIRED' | 'ARCHIVED';

/** Each tab maps to a single status filter (the API takes one status). Drafts, unpaid and changes-requested listings appear under "all". */
const TAB_STATUS: Record<Tab, ListingStatus | undefined> = {
  all: undefined,
  ACTIVE: ListingStatus.ACTIVE,
  PENDING: ListingStatus.PENDING_MODERATION,
  MATCHED: ListingStatus.MATCHED,
  RESOLVED: ListingStatus.RESOLVED,
  EXPIRED: ListingStatus.EXPIRED,
  ARCHIVED: ListingStatus.ARCHIVED,
};

export function MyListingsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('all');
  const query = useMyListings({ status: TAB_STATUS[tab] });
  return (
    <div className="space-y-4">
      <PageHeader title={t('listing:myListings')} />
      <Tabs
        ariaLabel={t('listing:myListings')}
        value={tab}
        onChange={setTab}
        tabs={(Object.keys(TAB_STATUS) as Tab[]).map((k) => ({ value: k, label: t(`listing:myTabs.${k}`) }))}
      />
      <ListingFeed
        query={query}
        showStatus
        empty={
          <EmptyState
            icon={<ListIcon />}
            title={t('listing:myEmpty')}
            action={
              <Link to="/create/found">
                <Button>{t('common:addListing')}</Button>
              </Link>
            }
          />
        }
      />
    </div>
  );
}
