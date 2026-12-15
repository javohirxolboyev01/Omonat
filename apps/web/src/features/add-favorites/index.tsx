import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ListingDetails } from '@omonat/shared-types';
import { useTranslation } from 'react-i18next';
import { api, errorMessage, qk } from '@/shared/api';
import { haptic } from '@/shared/lib/telegram';
import { HeartFilledIcon, HeartIcon, IconButton, toast } from '@/shared/ui';

/** Optimistically toggles a favorite and rolls back on failure. */
export function useToggleFavorite(listingId: string) {
  const qc = useQueryClient();
  const { t } = useTranslation();
  const key = qk.listings.detail(listingId);
  return useMutation({
    mutationFn: (next: boolean) => (next ? api.favorites.add(listingId) : api.favorites.remove(listingId)),
    onMutate: async (next) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<ListingDetails>(key);
      if (previous) qc.setQueryData<ListingDetails>(key, { ...previous, isFavorite: next });
      haptic.selection();
      return { previous };
    },
    onError: (error, _next, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
      toast.error(errorMessage(error, t));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: qk.favorites });
    },
  });
}

export function FavoriteButton({ listingId, isFavorite }: { listingId: string; isFavorite: boolean }) {
  const { t } = useTranslation();
  const toggle = useToggleFavorite(listingId);
  return (
    <IconButton
      label={isFavorite ? t('listing:removeFavorite') : t('listing:addFavorite')}
      aria-pressed={isFavorite}
      onClick={() => toggle.mutate(!isFavorite)}
      className={isFavorite ? 'text-danger' : undefined}
    >
      {isFavorite ? <HeartFilledIcon /> : <HeartIcon />}
    </IconButton>
  );
}
