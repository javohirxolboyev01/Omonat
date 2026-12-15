import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClaimStatus, pickLocalized, type Language } from '@omonat/constants';
import type { OwnershipClaim, VerificationField } from '@omonat/shared-types';
import { useTranslation } from 'react-i18next';
import { api, errorMessage, qk } from '@/shared/api';
import { formatRelative } from '@/shared/lib/format';
import { haptic } from '@/shared/lib/telegram';
import { Badge, Button, Card, FormField, Input, Notice, ShieldIcon, Sheet, Textarea, toast } from '@/shared/ui';
import { PublicUserCard } from '@/entities/user';

export function useListingClaims(listingId: string, enabled: boolean) {
  return useQuery({ queryKey: qk.listings.claims(listingId), queryFn: () => api.listings.claims(listingId), enabled });
}

export function useMyClaims() {
  return useQuery({ queryKey: qk.claimsMine, queryFn: () => api.claims.mine() });
}

const CLAIM_TONE: Record<ClaimStatus, 'warning' | 'success' | 'danger' | 'neutral'> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  WITHDRAWN: 'neutral',
};

export function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  const { t } = useTranslation();
  return <Badge tone={CLAIM_TONE[status]}>{t(`listing:claimStatus.${status}`)}</Badge>;
}

/**
 * "This is mine" — the claimant answers the category's verification questions.
 * Never asks for secrets such as PINs, passwords or one-time codes.
 */
export function ClaimForm({
  open,
  onClose,
  listingId,
  fields,
}: {
  open: boolean;
  onClose: () => void;
  listingId: string;
  fields: VerificationField[];
}) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [message, setMessage] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const create = useMutation({
    mutationFn: () => api.listings.createClaim(listingId, { message: message.trim(), answers }),
    onSuccess: () => {
      haptic.success();
      toast.success(t('listing:claimSent'));
      void qc.invalidateQueries({ queryKey: qk.listings.detail(listingId) });
      void qc.invalidateQueries({ queryKey: qk.claimsMine });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const tooShort = message.trim().length < 10;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('listing:claimTitle')}
      footer={
        <Button block onClick={() => create.mutate()} disabled={tooShort} loading={create.isPending}>
          {t('listing:claimSubmit')}
        </Button>
      }
    >
      <div className="space-y-4">
        <Notice icon={<ShieldIcon size={18} />}>{t('listing:claimIntro')}</Notice>
        {fields.map((f) => (
          <FormField key={f.key} label={pickLocalized(f.label, i18n.language as Language)}>
            {(p) => (
              <Input
                {...p}
                maxLength={300}
                value={answers[f.key] ?? ''}
                onChange={(e) => setAnswers((a) => ({ ...a, [f.key]: e.target.value }))}
              />
            )}
          </FormField>
        ))}
        <FormField label={t('listing:claimMessage')} hint={t('listing:claimMessageHint')} required>
          {(p) => <Textarea {...p} rows={4} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />}
        </FormField>
        <p className="text-xs text-hint">{t('listing:neverShareSecrets')}</p>
      </div>
    </Sheet>
  );
}

/** Claims received on the owner's FOUND listing, with approve/reject. */
export function ClaimsReview({ listingId, fields }: { listingId: string; fields: VerificationField[] }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data, isLoading } = useListingClaims(listingId, true);
  const decide = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'REJECTED' }) => api.claims.decide(id, { decision }),
    onSuccess: (claim: OwnershipClaim) => {
      void qc.invalidateQueries({ queryKey: qk.listings.claims(listingId) });
      void qc.invalidateQueries({ queryKey: qk.listings.detail(listingId) });
      if (claim.status === ClaimStatus.APPROVED && claim.conversationId) navigate(`/conversations/${claim.conversationId}`);
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });

  if (isLoading || !data?.length) return isLoading ? null : <p className="text-sm text-hint">{t('listing:noClaims')}</p>;
  const label = (key: string) => {
    const f = fields.find((x) => x.key === key);
    return f ? pickLocalized(f.label, lang) : key;
  };

  return (
    <div className="space-y-3">
      <Notice tone="warning">{t('listing:claimReviewTip')}</Notice>
      {data.map((c) => (
        <Card key={c.id} className="space-y-3 border border-separator">
          <div className="flex items-start justify-between gap-2">
            <PublicUserCard user={c.claimant} />
            <ClaimStatusBadge status={c.status} />
          </div>
          {Object.entries(c.answers).length ? (
            <dl className="space-y-1 text-sm">
              {Object.entries(c.answers).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-hint">{label(k)}</dt>
                  <dd>{v || '—'}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <p className="text-sm whitespace-pre-line">{c.message}</p>
          <p className="text-xs text-hint">{formatRelative(c.createdAt, lang)}</p>
          {c.status === ClaimStatus.PENDING ? (
            <div className="flex gap-2">
              <Button
                variant="danger"
                className="flex-1"
                disabled={decide.isPending}
                onClick={() => decide.mutate({ id: c.id, decision: 'REJECTED' })}
              >
                {t('listing:reject')}
              </Button>
              <Button className="flex-1" loading={decide.isPending} onClick={() => decide.mutate({ id: c.id, decision: 'APPROVED' })}>
                {t('listing:approve')}
              </Button>
            </div>
          ) : c.conversationId ? (
            <Button variant="outline" block onClick={() => navigate(`/conversations/${c.conversationId}`)}>
              {t('conversations:open')}
            </Button>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
