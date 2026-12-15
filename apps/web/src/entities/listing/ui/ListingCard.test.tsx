import { beforeAll, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ListingStatus, ListingType } from '@omonat/constants';
import type { ListingSummary } from '@omonat/shared-types';
import { setupI18n } from '@/test/i18n';
import { ListingCard } from './ListingCard';

const listing = (over: Partial<ListingSummary> = {}): ListingSummary => ({
  id: '0f8fad5b-d9cb-469f-a165-70867728950e',
  type: ListingType.LOST,
  status: ListingStatus.ACTIVE,
  title: 'Black Samsung phone',
  category: { id: 'c1', name: 'Phones', icon: null },
  region: { id: 'r1', name: 'Tashkent' },
  district: { id: 'd1', name: 'Chilonzor' },
  eventDate: '2026-12-10',
  rewardEnabled: false,
  rewardAmount: null,
  coverImage: null,
  publishedAt: null,
  createdAt: '2026-12-10T10:00:00Z',
  isFavorite: false,
  ...over,
});

const renderCard = (l: ListingSummary, props: { showStatus?: boolean } = {}) =>
  render(
    <MemoryRouter>
      <ListingCard listing={l} {...props} />
    </MemoryRouter>,
  );

beforeAll(async () => {
  await setupI18n('en');
});

describe('ListingCard', () => {
  it('renders the public summary and links to the listing', () => {
    renderCard(listing());
    const link = screen.getByRole('link', { name: 'Lost: Black Samsung phone' });
    expect(link).toHaveAttribute('href', '/listings/0f8fad5b-d9cb-469f-a165-70867728950e');
    expect(screen.getByText('Lost')).toBeInTheDocument();
    expect(screen.getByText('Phones')).toBeInTheDocument();
    expect(screen.getByText('Chilonzor, Tashkent')).toBeInTheDocument();
    expect(screen.getByText('10 December 2026')).toBeInTheDocument();
    expect(screen.queryByText('Reward')).not.toBeInTheDocument();
  });

  it('labels FOUND listings and shows the reward badge only when enabled', () => {
    const { unmount } = renderCard(listing({ type: ListingType.FOUND }));
    expect(screen.getByText('Found')).toBeInTheDocument();
    unmount();
    renderCard(listing({ rewardEnabled: true, rewardAmount: 200000 }));
    expect(screen.getByText('Reward')).toBeInTheDocument();
  });

  it('shows the status only when asked', () => {
    renderCard(listing({ status: ListingStatus.PENDING_MODERATION }), { showStatus: true });
    expect(screen.getByText('Under review')).toBeInTheDocument();
  });

  it('never renders private details even if the object carries them', () => {
    const leaky = { ...listing(), privateDetails: 'SERIAL-123456', phone: '+998901234567' } as ListingSummary;
    const { container } = renderCard(leaky);
    expect(container.textContent).not.toContain('SERIAL-123456');
    expect(container.textContent).not.toContain('+998901234567');
  });

  it('translates into Uzbek', async () => {
    cleanup();
    await setupI18n('uz-Latn');
    renderCard(listing());
    expect(screen.getByText('10 dekabr 2026')).toBeInTheDocument();
    expect(screen.getByText('Yoʻqolgan')).toBeInTheDocument();
    cleanup();
    await act(() => setupI18n('en'));
  });
});
