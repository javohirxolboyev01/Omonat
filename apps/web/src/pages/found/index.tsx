import { ListingType } from '@omonat/constants';
import { TypeFeedPage } from '@/pages/lost';

export function FoundPage() {
  return <TypeFeedPage type={ListingType.FOUND} />;
}
