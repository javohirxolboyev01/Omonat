import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ClaimStatus, type Language } from '@omonat/constants';
import { useTranslation } from 'react-i18next';
import { ClaimStatusBadge, useMyClaims } from '@/features/verify-ownership';
import { api, errorMessage, qk } from '@/shared/api';
import { formatRelative } from '@/shared/lib/format';
import { Button, Card, EmptyState, ErrorState, PageHeader, PageSpinner, ShieldIcon, toast } from '@/shared/ui';

export function ClaimsPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useMyClaims();
  const withdraw = useMutation({
    mutationFn: (id: string) => api.claims.withdraw(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk.claimsMine }),
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  return (
    <div className="space-y-4">
      <PageHeader title={t('listing:myClaims')} subtitle={t('listing:myClaimsHint')} />
      {isLoading ? (
        <PageSpinner />
      ) : isError ? (
        <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />
      ) : !data?.length ? (
        <EmptyState icon={<ShieldIcon />} title={t('listing:noMyClaims')} />
      ) : (
        <ul className="space-y-2">
          {data.map((c) => (
            <li key={c.id}>
              <Card className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Link to={`/listings/${c.listingId}`} className="truncate font-medium text-link">
                    {c.listingTitle}
                  </Link>
                  <ClaimStatusBadge status={c.status} />
                </div>
                <p className="line-clamp-2 text-sm text-hint">{c.message}</p>
                {c.decisionNote ? <p className="text-sm">{c.decisionNote}</p> : null}
                <p className="text-xs text-hint">{formatRelative(c.createdAt, i18n.language as Language)}</p>
                <div className="flex gap-2">
                  {c.conversationId ? (
                    <Link to={`/conversations/${c.conversationId}`} className="flex-1">
                      <Button block size="sm">
                        {t('conversations:open')}
                      </Button>
                    </Link>
                  ) : null}
                  {c.status === ClaimStatus.PENDING ? (
                    <Button variant="ghost" size="sm" loading={withdraw.isPending && withdraw.variables === c.id} onClick={() => withdraw.mutate(c.id)}>
                      {t('listing:withdrawClaim')}
                    </Button>
                  ) : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
