import { Navigate, useParams } from 'react-router';
import { ListingType } from '@omonat/constants';
import { useTranslation } from 'react-i18next';
import { useListing } from '@/entities/listing';
import { ListingWizard } from '@/widgets/listing-wizard';
import { errorMessage } from '@/shared/api';
import { EmptyState, ErrorState, PageHeader, PageSpinner } from '@/shared/ui';

export function CreateListingPage() {
  const { kind } = useParams<{ kind: string }>();
  const { t } = useTranslation();
  if (kind !== 'lost' && kind !== 'found') return <Navigate to="/" replace />;
  const type = kind === 'lost' ? ListingType.LOST : ListingType.FOUND;
  return (
    <div className="space-y-4">
      <PageHeader title={t(`create:pageTitle.${type}`)} subtitle={t(`create:pageSubtitle.${type}`)} />
      <ListingWizard key={type} type={type} />
    </div>
  );
}

export function EditListingPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const { data: listing, isLoading, isError, error, refetch } = useListing(id);
  if (isLoading) return <PageSpinner />;
  if (isError || !listing) return <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />;
  if (!listing.isOwner || !listing.ownerView?.allowedActions.includes('edit')) {
    return <EmptyState title={t('errors:LISTING_NOT_EDITABLE')} />;
  }
  return (
    <div className="space-y-4">
      <PageHeader title={t('create:editTitle')} />
      <ListingWizard key={listing.id} type={listing.type} listing={listing} />
    </div>
  );
}
