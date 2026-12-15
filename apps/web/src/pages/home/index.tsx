import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ListingType } from '@topdim/constants';
import { useTranslation } from 'react-i18next';
import { useListingFeed } from '@/entities/listing';
import { regionName, usePreferredRegion, useRegions } from '@/entities/location';
import { useCurrentUser } from '@/entities/user';
import { SearchInput } from '@/features/search-listings';
import { LostFoundChoice } from '@/widgets/bottom-navigation';
import { CategoryGrid } from '@/widgets/category-grid';
import { HomeVerse } from '@/widgets/home-verse';
import { ListingStrip } from '@/widgets/listing-feed';
import { Card, ChevronRightIcon, Section, ShieldIcon } from '@/shared/ui';

export function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [q, setQ] = useState('');
  const regionId = usePreferredRegion((s) => s.regionId);
  const { data: regions } = useRegions();

  const lost = useListingFeed({ type: ListingType.LOST, sort: 'newest', pageSize: 10 });
  const found = useListingFeed({ type: ListingType.FOUND, sort: 'newest', pageSize: 10 });
  const nearby = useListingFeed({ regionId: regionId ?? undefined, sort: 'newest', pageSize: 10 }, Boolean(regionId));

  return (
    <div className="space-y-6">
      <div className="space-y-1 px-1">
        <h1 className="text-2xl font-extrabold tracking-tight">{t('home:greeting', { name: user?.firstName ?? '' })}</h1>
        <p className="text-sm text-hint">{t('home:tagline')}</p>
      </div>

      <HomeVerse />

      <SearchInput
        value={q}
        onChange={setQ}
        onCommit={(value) => navigate(value ? `/search?q=${encodeURIComponent(value)}` : '/search')}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <LostFoundChoice kind="lost" onClick={() => navigate('/create/lost')} />
        <LostFoundChoice kind="found" onClick={() => navigate('/create/found')} />
      </div>

      <Section title={t('home:categories')}>
        <CategoryGrid limit={8} onSelect={(c) => navigate(`/search?categoryId=${c.id}`)} />
      </Section>

      <Section title={t('home:recentLost')} action={<SeeAll to="/lost" />}>
        <ListingStrip items={lost.data?.items} isLoading={lost.isLoading} isError={lost.isError} onRetry={() => void lost.refetch()} />
      </Section>

      <Section title={t('home:recentFound')} action={<SeeAll to="/found" />}>
        <ListingStrip items={found.data?.items} isLoading={found.isLoading} isError={found.isError} onRetry={() => void found.refetch()} />
      </Section>

      {regionId ? (
        <Section
          title={t('home:nearYou', { region: regionName(regions, regionId) ?? '' })}
          action={<SeeAll to={`/search?regionId=${regionId}`} />}
        >
          <ListingStrip items={nearby.data?.items} isLoading={nearby.isLoading} isError={nearby.isError} onRetry={() => void nearby.refetch()} />
        </Section>
      ) : null}

      <Card className="flex gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-strong">
          <ShieldIcon />
        </span>
        <div className="space-y-1">
          <h2 className="font-semibold">{t('home:safetyTitle')}</h2>
          <p className="text-sm text-hint">{t('home:safetyText')}</p>
          <Link to="/help" className="inline-flex min-h-9 items-center text-sm font-medium text-link">
            {t('home:safetyMore')}
          </Link>
        </div>
      </Card>
    </div>
  );
}

function SeeAll({ to }: { to: string }) {
  const { t } = useTranslation();
  return (
    <Link to={to} className="inline-flex min-h-9 items-center gap-0.5 text-sm text-link">
      {t('common:seeAll')}
      <ChevronRightIcon size={16} />
    </Link>
  );
}
