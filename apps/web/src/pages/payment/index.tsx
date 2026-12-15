import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ListingStatus, PaymentProvider, PaymentStatus, type Language } from '@topdim/constants';
import type { MediaItem, PaymentCheckout } from '@topdim/shared-types';
import { useTranslation } from 'react-i18next';
import { useListing } from '@/entities/listing';
import { MediaImage } from '@/entities/media';
import { PaymentStatusBadge } from '@/entities/payment';
import { usePaymentFlow, usePaymentProviders } from '@/features/make-payment';
import { PhotoUploader } from '@/features/upload-media';
import { api, errorMessage, qk } from '@/shared/api';
import { cn } from '@/shared/lib/cn';
import { formatDate, formatMoney } from '@/shared/lib/format';
import { haptic, useMainButton } from '@/shared/lib/telegram';
import {
  Button,
  Card,
  CheckIcon,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Notice,
  PageHeader,
  PageSpinner,
  Spinner,
  Textarea,
  WalletIcon,
  toast,
} from '@/shared/ui';

export function PaymentPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const listing = useListing(id);
  const providers = usePaymentProviders();
  const flow = usePaymentFlow(id, listing.data?.ownerView?.latestPayment);
  const [provider, setProvider] = useState<PaymentProvider | null>(null);

  const enabled = (providers.data ?? []).filter((p) => p.enabled);
  const chosen = provider ?? enabled[0]?.provider ?? null;
  const payment = flow.payment;
  const fee = listing.data?.ownerView?.publicationFeeUzs ?? 0;
  const alreadyPublished = Boolean(listing.data && listing.data.status !== ListingStatus.PENDING_PAYMENT && !flow.isPaid);

  const start = () => {
    if (!chosen) return;
    flow.create.mutate({ provider: chosen }, { onError: (e) => toast.error(errorMessage(e, t)) });
  };

  // With a single enabled provider (normally CARD_TRANSFER), skip the picker and create the payment directly.
  const autoStart = !payment && !flow.loading && enabled.length === 1 && !alreadyPublished && listing.data;
  useEffect(() => {
    if (autoStart && !flow.create.isPending && !flow.create.isError) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  const native = useMainButton({
    text: t('payments:continue'),
    onClick: start,
    visible: Boolean(!payment && !alreadyPublished && chosen && enabled.length > 1),
    loading: flow.create.isPending,
  });

  if (listing.isLoading || providers.isLoading || flow.loading) return <PageSpinner />;
  if (listing.isError || !listing.data) return <ErrorState message={errorMessage(listing.error, t)} onRetry={() => void listing.refetch()} />;
  const l = listing.data;

  if (flow.isPaid) {
    return (
      <EmptyState
        icon={<CheckIcon />}
        title={t('payments:successTitle')}
        description={t('payments:successText')}
        action={
          <Link to={`/listings/${l.id}`}>
            <Button>{t('payments:viewListing')}</Button>
          </Link>
        }
      />
    );
  }
  if (alreadyPublished) {
    return (
      <EmptyState
        title={t('payments:notRequired')}
        action={
          <Link to={`/listings/${l.id}`}>
            <Button>{t('payments:viewListing')}</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title={t('payments:pageTitle')} subtitle={l.title} />
      <Card className="space-y-2">
        <div className="flex items-start justify-between gap-3 text-lg font-bold">
          <span className="min-w-0">{t('payments:publicationFee')}</span>
          {/* The amount never wraps: "5 000" and "so'm" stay on one line. */}
          <span className="shrink-0 whitespace-nowrap text-brand-strong">{formatMoney(fee, lang)}</span>
        </div>
        <p className="text-sm text-hint">{t('payments:feeExplain')}</p>
      </Card>

      {!payment ? (
        !enabled.length ? (
          <Notice tone="danger">{t('payments:noProviders')}</Notice>
        ) : flow.create.isPending || autoStart ? (
          <PageSpinner />
        ) : (
          <>
            <div role="radiogroup" aria-label={t('payments:chooseProvider')} className="grid gap-2">
              {enabled.map((p) => (
                <button
                  key={p.provider}
                  type="button"
                  role="radio"
                  aria-checked={chosen === p.provider}
                  onClick={() => setProvider(p.provider)}
                  className={cn(
                    'flex min-h-14 items-center gap-3 rounded-2xl border bg-surface px-4 text-left',
                    chosen === p.provider ? 'border-brand ring-2 ring-brand/30' : 'border-separator',
                  )}
                >
                  <WalletIcon className="text-brand" />
                  <span className="flex-1 font-medium">{t(`payments:providers.${p.provider}`)}</span>
                  {chosen === p.provider ? <CheckIcon size={18} className="text-brand" /> : null}
                </button>
              ))}
            </div>
            {flow.create.isError ? <ErrorState message={errorMessage(flow.create.error, t)} onRetry={start} /> : null}
            {!native ? (
              <Button block size="lg" disabled={!chosen} onClick={start}>
                {t('payments:continue')}
              </Button>
            ) : null}
          </>
        )
      ) : (
        <PaymentState payment={payment} flow={flow} />
      )}
      <p className="text-center text-xs text-hint">{t('payments:secureNote')}</p>
    </div>
  );
}

function PaymentState({ payment, flow }: { payment: PaymentCheckout; flow: ReturnType<typeof usePaymentFlow> }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const sandbox = payment.provider === PaymentProvider.SANDBOX;

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex items-center justify-between px-1">
        <span className="text-sm">{t('payments:currentStatus')}</span>
        <PaymentStatusBadge status={payment.status} />
      </div>

      {payment.status === PaymentStatus.PENDING && payment.cardTransfer ? (
        <>
          <CardTransferDetailsCard payment={payment} />
          <ProofForm flow={flow} />
        </>
      ) : null}

      {payment.status === PaymentStatus.PROCESSING ? (
        <Card className="space-y-3">
          <div className="flex items-center gap-2 font-semibold">
            <Spinner size={18} />
            {t('payments:underReviewTitle')}
          </div>
          <p className="text-sm text-hint">{t('payments:underReviewText')}</p>
          {payment.proof ? (
            <div className="flex gap-3 rounded-xl bg-muted p-3 text-sm">
              {payment.proof.receiptImage ? (
                <MediaImage media={payment.proof.receiptImage} alt={t('payments:receipt')} className="h-16 w-16 shrink-0 rounded-lg" />
              ) : null}
              <div>
                <p>{t('payments:paidFromCard', { last4: payment.proof.payerCardLast4 })}</p>
                <p className="text-xs text-hint">{t('payments:submittedAt', { date: formatDate(payment.proof.submittedAt, lang, { withTime: true }) })}</p>
                {payment.proof.note ? <p className="text-xs text-hint">{payment.proof.note}</p> : null}
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}

      {payment.status === PaymentStatus.FAILED || payment.status === PaymentStatus.EXPIRED || payment.status === PaymentStatus.CANCELLED ? (
        <Card className="space-y-3">
          <Notice tone="danger">
            {payment.status === PaymentStatus.FAILED ? t('payments:rejectedTitle') : t(`payments:status.${payment.status}`)}
            {payment.rejectionReason ? (
              <span className="mt-1 block">
                {t('payments:rejectionReason')}: {payment.rejectionReason}
              </span>
            ) : null}
          </Notice>
          <p className="text-sm text-hint">{t('payments:tryAgainHint')}</p>
          <Button block loading={flow.create.isPending} onClick={flow.retry}>
            {t('payments:tryAgain')}
          </Button>
        </Card>
      ) : null}

      {sandbox && (payment.status === PaymentStatus.PENDING || payment.status === PaymentStatus.PROCESSING) ? (
        <div className="space-y-2 rounded-xl border border-dashed border-separator p-3">
          <p className="text-xs text-hint">{t('payments:sandboxNote')}</p>
          <Button
            variant="secondary"
            block
            loading={flow.completeSandbox.isPending}
            onClick={() => flow.completeSandbox.mutate(payment.id, { onError: (e) => toast.error(errorMessage(e, t)) })}
          >
            {t('payments:sandboxComplete')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function CardTransferDetailsCard({ payment }: { payment: PaymentCheckout }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const ct = payment.cardTransfer!;
  const copy = async (value: string) => {
    if (await copyText(value)) {
      haptic.success();
      toast.success(t('payments:copied'));
    } else toast.error(t('payments:copyFailed'));
  };
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">{t('payments:transferTitle')}</h2>
      <p className="text-sm text-hint">{t('payments:transferIntro', { amount: formatMoney(ct.amount, lang) })}</p>
      <div className="rounded-xl bg-muted p-3">
        <p className="text-xs text-hint">{t('payments:cardNumber')}</p>
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-lg font-semibold tracking-wider" translate="no">
            {ct.cardNumber}
          </p>
          <Button size="sm" variant="outline" onClick={() => void copy(ct.cardNumber.replace(/\s/g, ''))}>
            {t('payments:copy')}
          </Button>
        </div>
        <p className="mt-2 text-sm">
          {t('payments:cardHolder')}: <span className="font-medium">{ct.cardHolder}</span>
        </p>
        {ct.bankName ? (
          <p className="text-sm">
            {t('payments:bank')}: <span className="font-medium">{ct.bankName}</span>
          </p>
        ) : null}
      </div>
      <div className="flex items-center justify-between rounded-xl bg-lost-soft p-3">
        <div>
          <p className="text-xs text-hint">{t('payments:exactAmount')}</p>
          <p className="text-lg font-bold">{formatMoney(ct.amount, lang)}</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void copy(String(ct.amount))}>
          {t('payments:copy')}
        </Button>
      </div>
      <div className="flex items-center justify-between rounded-xl bg-muted p-3">
        <div>
          <p className="text-xs text-hint">{t('payments:reference')}</p>
          <p className="font-mono font-semibold">{ct.reference}</p>
          <p className="text-xs text-hint">{t('payments:referenceHint')}</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void copy(ct.reference)}>
          {t('payments:copy')}
        </Button>
      </div>
      <Notice tone="warning">{t('payments:exactAmountWarning')}</Notice>
    </Card>
  );
}

function ProofForm({ flow }: { flow: ReturnType<typeof usePaymentFlow> }) {
  const { t } = useTranslation();
  const [receipt, setReceipt] = useState<MediaItem[]>([]);
  const [last4, setLast4] = useState('');
  const [note, setNote] = useState('');
  const valid = receipt.length === 1 && /^\d{4}$/.test(last4);

  const submit = () => {
    if (!valid) return;
    flow.submitProof.mutate(
      { receiptMediaId: receipt[0]!.id, payerCardLast4: last4, note: note.trim() || undefined },
      {
        onSuccess: () => {
          haptic.success();
          toast.success(t('payments:proofSent'));
        },
        onError: (e) => toast.error(errorMessage(e, t)),
      },
    );
  };
  const native = useMainButton({ text: t('payments:submitProof'), onClick: submit, disabled: !valid, loading: flow.submitProof.isPending });

  return (
    <Card className="space-y-4">
      <h2 className="font-semibold">{t('payments:proofTitle')}</h2>
      <p className="text-sm text-hint">{t('payments:proofIntro')}</p>
      <div className="space-y-1.5">
        <p className="px-1 text-sm font-medium">
          {t('payments:receipt')} <span className="text-danger">*</span>
        </p>
        <PhotoUploader value={receipt} onChange={setReceipt} max={1} hint={t('payments:receiptHint')} />
      </div>
      <FormField
        label={t('payments:payerCardLast4')}
        hint={t('payments:payerCardLast4Hint')}
        required
        error={last4 && !/^\d{4}$/.test(last4) ? 'validation:cardLast4' : undefined}
      >
        {(p) => (
          <Input
            {...p}
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            placeholder="1234"
            value={last4}
            onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        )}
      </FormField>
      <FormField label={t('payments:note')}>
        {(p) => <Textarea {...p} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />}
      </FormField>
      {!native ? (
        <Button block size="lg" disabled={!valid} loading={flow.submitProof.isPending} onClick={submit}>
          {t('payments:submitProof')}
        </Button>
      ) : null}
    </Card>
  );
}

export function PaymentsHistoryPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.payments, queryFn: () => api.payments.mine() });
  return (
    <div className="space-y-4">
      <PageHeader title={t('payments:historyTitle')} />
      {isLoading ? (
        <PageSpinner />
      ) : isError ? (
        <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />
      ) : !data?.length ? (
        <EmptyState icon={<WalletIcon />} title={t('payments:none')} />
      ) : (
        <ul className="divide-y divide-separator overflow-hidden rounded-2xl bg-surface">
          {data.map((p) => (
            <li key={p.id}>
              <Link to={p.listingId ? `/listings/${p.listingId}` : '#'} className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted">
                <div>
                  <p className="text-sm font-medium">
                    {t(`payments:purpose.${p.purpose}`)} · {formatMoney(p.amount, lang)}
                  </p>
                  <p className="text-xs text-hint">
                    {t(`payments:providers.${p.provider}`)} · {formatDate(p.createdAt, lang, { withTime: true })}
                  </p>
                </div>
                <PaymentStatusBadge status={p.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
