import { useEffect, useRef, useState, type ReactNode } from 'react';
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
      <PageHeader title={t('payments:pageTitle')} subtitle={t('payments:forListing', { title: l.title })} />
      <Card className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-hint">{t('payments:amountLabel')}</p>
          <p className="text-sm">{t('payments:feeExplain')}</p>
        </div>
        {/* The amount never wraps: "5 000" and "so'm" stay on one line. */}
        <span className="shrink-0 whitespace-nowrap text-2xl font-bold text-brand-strong">{formatMoney(fee, lang)}</span>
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
    </div>
  );
}

/** Numbered step heading: a green circle with the step number (or a tick once done) and a title. */
function StepTitle({ n, done, children }: { n: number; done?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
          done ? 'bg-brand text-white' : 'bg-brand-soft text-brand-strong',
        )}
        aria-hidden
      >
        {done ? <CheckIcon size={16} /> : n}
      </span>
      <h2 className="font-semibold">{children}</h2>
    </div>
  );
}

function PaymentState({ payment, flow }: { payment: PaymentCheckout; flow: ReturnType<typeof usePaymentFlow> }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const sandbox = payment.provider === PaymentProvider.SANDBOX;

  return (
    <div className="space-y-4" aria-live="polite">
      {payment.status === PaymentStatus.PENDING && payment.cardTransfer ? (
        <>
          <CardTransferDetailsCard payment={payment} />
          <ProofForm flow={flow} />
          <div className="space-y-2 rounded-3xl bg-muted p-4">
            <StepTitle n={3}>{t('payments:step3Title')}</StepTitle>
            <p className="text-sm text-hint">{t('payments:step3Text')}</p>
          </div>
        </>
      ) : null}

      {payment.status === PaymentStatus.PROCESSING ? (
        <Card className="space-y-4">
          <StepTitle n={2} done>
            {t('payments:underReviewTitle')}
          </StepTitle>
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center">
              <Spinner size={18} />
            </span>
            <div className="space-y-1">
              <p className="font-semibold">{t('payments:step3Title')}</p>
              <p className="text-sm text-hint">{t('payments:underReviewText')}</p>
            </div>
          </div>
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
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm">{t('payments:currentStatus')}</span>
            <PaymentStatusBadge status={payment.status} />
          </div>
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
      <StepTitle n={1}>{t('payments:step1Title', { amount: formatMoney(ct.amount, lang) })}</StepTitle>
      <p className="text-sm text-hint">{t('payments:step1Text', { amount: formatMoney(ct.amount, lang) })}</p>
      <div className="space-y-2 rounded-2xl bg-muted p-3">
        <p className="text-xs text-hint">{t('payments:cardNumber')}</p>
        {/* One line: the 16 digits must never wrap. */}
        <p className="whitespace-nowrap font-mono text-xl font-semibold" translate="no">
          {ct.cardNumber}
        </p>
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0 text-sm">
            <p>
              {t('payments:cardHolder')}: <span className="font-medium">{ct.cardHolder}</span>
            </p>
            {ct.bankName ? (
              <p>
                {t('payments:bank')}: <span className="font-medium">{ct.bankName}</span>
              </p>
            ) : null}
          </div>
          <Button size="sm" variant="outline" className="shrink-0" onClick={() => void copy(ct.cardNumber.replace(/\s/g, ''))}>
            {t('payments:copy')}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function ProofForm({ flow }: { flow: ReturnType<typeof usePaymentFlow> }) {
  const { t } = useTranslation();
  const [receipt, setReceipt] = useState<MediaItem[]>([]);
  const [last4, setLast4] = useState('');
  // Errors show only after the first tap, so the form does not open covered in red.
  const [tried, setTried] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);
  const last4Ref = useRef<HTMLDivElement>(null);
  const receiptMissing = receipt.length !== 1;
  const last4Invalid = !/^\d{4}$/.test(last4);

  // The button is never disabled: Telegram's disabled main button looks the same on iOS, so a tap that
  // did nothing was confusing. Instead a tap on an incomplete form says what is missing and scrolls to it.
  const submit = () => {
    if (receiptMissing || last4Invalid) {
      setTried(true);
      haptic.error();
      toast.error(t(receiptMissing ? 'payments:receiptMissing' : 'validation:cardLast4'));
      (receiptMissing ? receiptRef : last4Ref).current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    flow.submitProof.mutate(
      { receiptMediaId: receipt[0]!.id, payerCardLast4: last4 },
      {
        onSuccess: () => {
          haptic.success();
          toast.success(t('payments:proofSent'));
        },
        onError: (e) => toast.error(errorMessage(e, t)),
      },
    );
  };
  const native = useMainButton({ text: t('payments:submitProof'), onClick: submit, loading: flow.submitProof.isPending });

  return (
    <Card className="space-y-4">
      <StepTitle n={2}>{t('payments:step2Title')}</StepTitle>
      <p className="text-sm text-hint">{t('payments:step2Text')}</p>
      <div ref={receiptRef} className="space-y-1.5">
        <p className="px-1 text-sm font-semibold">
          {t('payments:receipt')} <span className="text-danger">*</span>
        </p>
        <div className={cn('rounded-2xl', tried && receiptMissing && 'ring-2 ring-danger ring-offset-2')}>
          <PhotoUploader value={receipt} onChange={setReceipt} max={1} hint={t('payments:receiptHint')} />
        </div>
        {tried && receiptMissing ? (
          <p className="px-1 text-[13px] font-medium text-danger" role="alert">
            {t('payments:receiptMissing')}
          </p>
        ) : null}
      </div>
      <div ref={last4Ref}>
        <FormField
          label={t('payments:payerCardLast4')}
          hint={t('payments:payerCardLast4Hint')}
          required
          error={(tried || last4.length === 4) && last4Invalid ? 'validation:cardLast4' : undefined}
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
      </div>
      {!native ? (
        <Button block size="lg" loading={flow.submitProof.isPending} onClick={submit}>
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
