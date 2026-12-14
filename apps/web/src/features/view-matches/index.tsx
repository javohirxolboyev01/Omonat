import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ListingMatch } from '@topdim/shared-types';
import { useTranslation } from 'react-i18next';
import { ListingCard } from '@/entities/listing';
import { api, errorMessage, qk } from '@/shared/api';
import { Button, Card, EmptyState, Skeleton, SparkIcon, toast } from '@/shared/ui';

export function useListingMatches(listingId: string, enabled = true) {
  return useQuery({ queryKey: qk.listings.matches(listingId), queryFn: () => api.listings.matches(listingId), enabled });
}

export function useMyMatches() {
  return useQuery({ queryKey: qk.matches, queryFn: () => api.matches.mine() });
}

/** Score as a whole percentage. */
export function matchPercent(score: number): number {
  return Math.round(Math.max(0, Math.min(1, score)) * 100);
}

/**
 * A potential match with an explainable score. Matches are suggestions only —
 * the system never declares two listings to be the same item.
 */
export function MatchCard({ match, onDismiss, dismissing }: { match: ListingMatch; onDismiss?: () => void; dismissing?: boolean }) {
  const { t } = useTranslation();
  const b = match.breakdown;
  const parts: Array<[string, number]> = [
    ['category', b.category],
    ['text', b.text],
    ['location', b.location],
    ['date', b.date],
  ];
  return (
    <Card className="space-y-3 border border-separator p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-brand-strong">{t('matching:score', { percent: matchPercent(match.score) })}</span>
        {onDismiss ? (
          <Button variant="ghost" size="sm" onClick={onDismiss} loading={dismissing}>
            {t('matching:dismiss')}
          </Button>
        ) : null}
      </div>
      <ListingCard listing={match.listing} />
      <div className="grid grid-cols-4 gap-2" aria-label={t('matching:breakdown')}>
        {parts.map(([key, value]) => (
          <div key={key} className="space-y-1">
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-brand" style={{ width: `${matchPercent(value)}%` }} />
            </div>
            <p className="text-[11px] text-hint">
              {t(`matching:components.${key}`)} {matchPercent(value)}%
            </p>
          </div>
        ))}
      </div>
      {b.reasons.length ? (
        <ul className="list-inside list-disc space-y-0.5 text-xs text-hint">
          {b.reasons.map((r, i) => (
            <li key={`${r.key}-${i}`}>{t(`matching:reasons.${r.key}`, { ...r.params, defaultValue: '' }) || t('matching:reasons.generic')}</li>
          ))}
        </ul>
      ) : null}
      <p className="text-[11px] text-hint">{t('matching:disclaimer')}</p>
    </Card>
  );
}

export function MatchesList({ listingId }: { listingId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data, isLoading } = useListingMatches(listingId);
  const dismiss = useMutation({
    mutationFn: (id: string) => api.matches.dismiss(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.listings.matches(listingId) });
      void qc.invalidateQueries({ queryKey: qk.matches });
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  if (isLoading) return <Skeleton className="h-40 w-full" />;
  const items = (data ?? []).filter((m) => m.status !== 'DISMISSED');
  if (!items.length) return <EmptyState icon={<SparkIcon />} title={t('matching:none')} description={t('matching:noneHint')} />;
  return (
    <div className="space-y-3">
      {items.map((m) => (
        <MatchCard
          key={m.id}
          match={m}
          onDismiss={() => dismiss.mutate(m.id)}
          dismissing={dismiss.isPending && dismiss.variables === m.id}
        />
      ))}
    </div>
  );
}
