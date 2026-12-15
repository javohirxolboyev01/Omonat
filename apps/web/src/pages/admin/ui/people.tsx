import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  PaymentStatus,
  ReportStatus,
  USER_ROLES,
  USER_STATUSES,
  type UserRole,
  UserStatus,
  type Language,
} from '@omonat/constants';
import type { AdminPayment, AdminReport, AdminUser } from '@omonat/shared-types';
import { useTranslation } from 'react-i18next';
import { isAdmin, useCurrentUser } from '@/entities/user';
import { MediaImage } from '@/entities/media';
import { PaymentStatusBadge } from '@/entities/payment';
import { api, errorMessage, qk } from '@/shared/api';
import { formatDate, formatMoney } from '@/shared/lib/format';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Input, PageHeader, PageSpinner, Pagination, Select, Tabs, toast } from '@/shared/ui';
import { ReasonDialog, Table, Td } from './shared';

// ------------------------------------------------------------------ Reports

export function AdminReportsPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<ReportStatus>(ReportStatus.OPEN);
  const [page, setPage] = useState(1);
  const params = { status, page, pageSize: 20 };
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.admin.reports(params),
    queryFn: () => api.admin.reports(params),
    placeholderData: keepPreviousData,
  });
  return (
    <div className="space-y-4">
      <PageHeader title={t('admin:nav.reports')} />
      <Tabs
        ariaLabel={t('admin:nav.reports')}
        value={status}
        onChange={(s) => {
          setStatus(s);
          setPage(1);
        }}
        tabs={[ReportStatus.OPEN, ReportStatus.RESOLVED, ReportStatus.DISMISSED].map((s) => ({ value: s, label: t(`admin:reportStatus.${s}`) }))}
      />
      {isLoading ? (
        <PageSpinner />
      ) : isError || !data ? (
        <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />
      ) : !data.items.length ? (
        <EmptyState title={t('admin:noReports')} />
      ) : (
        <div className="space-y-3">
          {data.items.map((r) => (
            <ReportCard key={r.id} report={r} />
          ))}
          <Pagination page={data.page} hasMore={data.hasMore} onChange={setPage} />
        </div>
      )}
    </div>
  );
}

function ReportCard({ report: r }: { report: AdminReport }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<'RESOLVED' | 'DISMISSED' | null>(null);
  const resolve = useMutation({
    mutationFn: (v: { status: 'RESOLVED' | 'DISMISSED'; note: string }) =>
      api.admin.resolveReport(r.id, { status: v.status, resolutionNote: v.note || undefined }),
    onSuccess: () => {
      setDialog(null);
      toast.success(t('admin:reportUpdated'));
      void qc.invalidateQueries({ queryKey: qk.admin.all });
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  return (
    <Card className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="danger">{t(`listing:reportReasons.${r.reason}`)}</Badge>
        <span className="text-xs text-hint">{formatDate(r.createdAt, i18n.language as Language, { withTime: true })}</span>
      </div>
      {r.description ? <p className="text-sm whitespace-pre-line">{r.description}</p> : null}
      <dl className="grid gap-1 text-xs text-hint sm:grid-cols-2">
        <div>
          {t('admin:reporter')}: {r.reporter.firstName}
          {r.reporter.username ? ` (@${r.reporter.username})` : ''}
        </div>
        {r.listing ? (
          <div>
            {t('admin:listing')}:{' '}
            <Link to={`/listings/${r.listing.id}`} className="text-link">
              {r.listing.title}
            </Link>{' '}
            ({t(`listing:status.${r.listing.status}`)})
          </div>
        ) : null}
        {r.reportedUser ? (
          <div>
            {t('admin:reportedUser')}: {r.reportedUser.firstName}
            {r.reportedUser.username ? ` (@${r.reportedUser.username})` : ''} · {t(`admin:userStatus.${r.reportedUser.status}`)}
          </div>
        ) : null}
        {r.moderator ? <div>{t('admin:handledBy', { name: r.moderator.firstName })}</div> : null}
      </dl>
      {r.resolutionNote ? <p className="text-sm">{r.resolutionNote}</p> : null}
      {r.status === ReportStatus.OPEN ? (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setDialog('RESOLVED')}>
            {t('admin:resolve')}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setDialog('DISMISSED')}>
            {t('admin:dismiss')}
          </Button>
          {r.listing ? (
            <Link to={`/admin/listings`} className="ml-auto self-center text-xs text-link">
              {t('admin:openListings')}
            </Link>
          ) : null}
        </div>
      ) : null}
      <ReasonDialog
        open={dialog !== null}
        required={false}
        title={dialog === 'RESOLVED' ? t('admin:resolve') : t('admin:dismiss')}
        confirmLabel={t('common:confirm')}
        loading={resolve.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={(note) => resolve.mutate({ status: dialog!, note })}
      />
    </Card>
  );
}

// ------------------------------------------------------------------ Users

export function AdminUsersPage() {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const debouncedQ = useDebouncedValue(q, 400);
  const params = { q: debouncedQ.trim() || undefined, role: role || undefined, status: status || undefined, page, pageSize: 20 };
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.admin.users(params),
    queryFn: () => api.admin.users(params),
    placeholderData: keepPreviousData,
  });
  return (
    <div className="space-y-4">
      <PageHeader title={t('admin:nav.users')} />
      <div className="grid gap-2 sm:grid-cols-3">
        <Input placeholder={t('admin:searchUsers')} aria-label={t('admin:searchUsers')} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label={t('admin:role')} value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">{t('admin:anyRole')}</option>
          {USER_ROLES.map((r) => (
            <option key={r} value={r}>
              {t(`profile:roles.${r}`)}
            </option>
          ))}
        </Select>
        <Select aria-label={t('admin:status')} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{t('admin:anyStatus')}</option>
          {USER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`admin:userStatus.${s}`)}
            </option>
          ))}
        </Select>
      </div>
      {isLoading ? (
        <PageSpinner />
      ) : isError || !data ? (
        <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />
      ) : (
        <>
          <Table head={[t('admin:user'), t('admin:role'), t('admin:status'), t('admin:listingsCount'), t('admin:reportsAgainst'), t('admin:joined'), '']}>
            {data.items.map((u) => (
              <UserRow key={u.id} user={u} />
            ))}
          </Table>
          <Pagination page={data.page} hasMore={data.hasMore} onChange={setPage} />
        </>
      )}
    </div>
  );
}

function UserRow({ user: u }: { user: AdminUser }) {
  const { t, i18n } = useTranslation();
  const me = useCurrentUser();
  const qc = useQueryClient();
  const [pending, setPending] = useState<{ role?: UserRole; status?: UserStatus } | null>(null);
  const update = useMutation({
    mutationFn: (v: { role?: UserRole; status?: UserStatus; reason: string }) => api.admin.updateUser(u.id, v),
    onSuccess: () => {
      setPending(null);
      toast.success(t('admin:userUpdated'));
      void qc.invalidateQueries({ queryKey: qk.admin.all });
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const self = me?.id === u.id;
  const canChangeRole = isAdmin(me) && !self;
  const suspended = u.status === UserStatus.SUSPENDED;
  return (
    <tr>
      <Td>
        <p className="font-medium">
          {u.firstName} {u.lastName ?? ''}
        </p>
        <p className="text-xs text-hint">
          {u.username ? `@${u.username} · ` : ''}ID {u.telegramId}
        </p>
      </Td>
      <Td>
        {canChangeRole ? (
          <Select
            aria-label={t('admin:role')}
            value={u.role}
            className="min-h-9 py-1 text-sm"
            onChange={(e) => setPending({ role: e.target.value as UserRole })}
          >
            {USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`profile:roles.${r}`)}
              </option>
            ))}
          </Select>
        ) : (
          t(`profile:roles.${u.role}`)
        )}
      </Td>
      <Td>
        <Badge tone={suspended ? 'danger' : 'success'}>{t(`admin:userStatus.${u.status}`)}</Badge>
      </Td>
      <Td>{u.listingsCount}</Td>
      <Td className={u.reportsAgainstCount ? 'font-semibold text-danger' : undefined}>{u.reportsAgainstCount}</Td>
      <Td>{formatDate(u.createdAt, i18n.language as Language)}</Td>
      <Td>
        {!self && u.status !== UserStatus.DELETED ? (
          <Button
            size="sm"
            variant={suspended ? 'outline' : 'danger'}
            onClick={() => setPending({ status: suspended ? UserStatus.ACTIVE : UserStatus.SUSPENDED })}
          >
            {suspended ? t('admin:reactivate') : t('admin:suspend')}
          </Button>
        ) : null}
        <ReasonDialog
          open={pending !== null}
          title={pending?.role ? t('admin:changeRoleTo', { role: t(`profile:roles.${pending.role}`) }) : pending?.status === UserStatus.SUSPENDED ? t('admin:suspend') : t('admin:reactivate')}
          confirmLabel={t('common:confirm')}
          danger={pending?.status === UserStatus.SUSPENDED}
          loading={update.isPending}
          onCancel={() => setPending(null)}
          onConfirm={(reason) => update.mutate({ ...pending, reason })}
        />
      </Td>
    </tr>
  );
}

// ------------------------------------------------------------------ Payments

/** Card-transfer review queue: admins compare the receipt with the incoming transfer, then confirm or reject. */
export function AdminPaymentsPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<string>(PaymentStatus.PROCESSING);
  const [provider, setProvider] = useState('');
  const [page, setPage] = useState(1);
  const params = { status: status || undefined, provider: provider || undefined, page, pageSize: 20 };
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.admin.payments(params),
    queryFn: () => api.admin.payments(params),
    placeholderData: keepPreviousData,
    refetchInterval: status === PaymentStatus.PROCESSING ? 60_000 : false,
  });
  return (
    <div className="space-y-4">
      <PageHeader title={t('admin:nav.payments')} subtitle={t('admin:paymentsHint')} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Select
          aria-label={t('admin:status')}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">{t('admin:anyStatus')}</option>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === PaymentStatus.PROCESSING ? t('admin:reviewQueue') : t(`payments:status.${s}`)}
            </option>
          ))}
        </Select>
        <Select aria-label={t('admin:provider')} value={provider} onChange={(e) => setProvider(e.target.value)}>
          <option value="">{t('admin:anyProvider')}</option>
          {PAYMENT_PROVIDERS.map((p) => (
            <option key={p} value={p}>
              {t(`payments:providers.${p}`)}
            </option>
          ))}
        </Select>
      </div>
      {isLoading ? (
        <PageSpinner />
      ) : isError || !data ? (
        <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />
      ) : !data.items.length ? (
        <EmptyState title={status === PaymentStatus.PROCESSING ? t('admin:reviewQueueEmpty') : t('payments:none')} />
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-hint">{t('admin:total', { count: data.total })}</p>
          {data.items.map((p) => (
            <AdminPaymentCard key={p.id} payment={p} />
          ))}
          <Pagination page={data.page} hasMore={data.hasMore} onChange={setPage} />
        </div>
      )}
    </div>
  );
}

function AdminPaymentCard({ payment: p }: { payment: AdminPayment }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<'confirm' | 'reject' | null>(null);
  const onDone = (key: string) => {
    setDialog(null);
    toast.success(t(key));
    void qc.invalidateQueries({ queryKey: qk.admin.all });
  };
  const confirm = useMutation({
    mutationFn: () => api.admin.confirmPayment(p.id),
    onSuccess: () => onDone('admin:paymentConfirmed'),
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const reject = useMutation({
    mutationFn: (reason: string) => api.admin.rejectPayment(p.id, { reason }),
    onSuccess: () => onDone('admin:paymentRejected'),
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const reviewable = p.status === PaymentStatus.PROCESSING;

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-lg font-bold tabular-nums">{formatMoney(p.amount, lang)}</span>
        <PaymentStatusBadge status={p.status} />
        <span className="font-mono text-sm">{p.reference}</span>
        <span className="ml-auto text-xs text-hint">{formatDate(p.createdAt, lang, { withTime: true })}</span>
      </div>
      <dl className="grid gap-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="inline text-hint">{t('admin:user')}: </dt>
          <dd className="inline">
            {p.user.firstName}
            {p.user.username ? ` (@${p.user.username})` : ''}
          </dd>
        </div>
        <div>
          <dt className="inline text-hint">{t('admin:listing')}: </dt>
          <dd className="inline">
            {p.listing ? (
              <Link to={`/listings/${p.listing.id}`} className="text-link">
                {p.listing.title}
              </Link>
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div>
          <dt className="inline text-hint">{t('admin:provider')}: </dt>
          <dd className="inline">{t(`payments:providers.${p.provider}`)}</dd>
        </div>
        {p.reviewedBy ? (
          <div>
            <dt className="inline text-hint">{t('admin:reviewedBy')}: </dt>
            <dd className="inline">
              {p.reviewedBy.firstName}
              {p.reviewedAt ? ` · ${formatDate(p.reviewedAt, lang, { withTime: true })}` : ''}
            </dd>
          </div>
        ) : null}
      </dl>
      {p.proof ? (
        <div className="flex gap-3 rounded-xl bg-muted p-3 text-sm">
          {p.proof.receiptImage ? (
            <a href={p.proof.receiptImage.url} target="_blank" rel="noreferrer" className="shrink-0" aria-label={t('admin:openReceipt')}>
              <MediaImage media={p.proof.receiptImage} alt={t('payments:receipt')} className="h-28 w-28 rounded-lg" />
            </a>
          ) : null}
          <div className="space-y-1">
            <p>{t('payments:paidFromCard', { last4: p.proof.payerCardLast4 })}</p>
            <p className="text-xs text-hint">{t('payments:submittedAt', { date: formatDate(p.proof.submittedAt, lang, { withTime: true }) })}</p>
            {p.proof.note ? <p className="text-xs whitespace-pre-line">{p.proof.note}</p> : null}
            {p.proof.receiptImage ? (
              <a href={p.proof.receiptImage.url} target="_blank" rel="noreferrer" className="text-xs text-link">
                {t('admin:openReceipt')}
              </a>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="text-xs text-hint">{t('admin:noProof')}</p>
      )}
      {p.failureReason ? <p className="text-sm text-danger">{t('payments:rejectionReason')}: {p.failureReason}</p> : null}
      {reviewable ? (
        <>
          <p className="text-xs text-hint">{t('admin:reviewInstruction', { amount: formatMoney(p.amount, lang), reference: p.reference })}</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setDialog('confirm')}>
              {t('admin:confirmPayment')}
            </Button>
            <Button size="sm" variant="danger" onClick={() => setDialog('reject')}>
              {t('admin:rejectPayment')}
            </Button>
          </div>
        </>
      ) : null}
      <ConfirmDialog
        open={dialog === 'confirm'}
        title={t('admin:confirmPayment')}
        message={t('admin:confirmPaymentText', { amount: formatMoney(p.amount, lang), reference: p.reference })}
        confirmLabel={t('admin:confirmPayment')}
        cancelLabel={t('common:cancel')}
        loading={confirm.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => confirm.mutate()}
      />
      <ReasonDialog
        open={dialog === 'reject'}
        title={t('admin:rejectPayment')}
        confirmLabel={t('admin:rejectPayment')}
        danger
        loading={reject.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={(reason) => reject.mutate(reason)}
      />
    </Card>
  );
}

// ------------------------------------------------------------------ Audit logs

export function AdminAuditLogsPage() {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState({ action: '', entityType: '', entityId: '', actorId: '' });
  const debounced = useDebouncedValue(filters, 400);
  const [page, setPage] = useState(1);
  const params = {
    action: debounced.action.trim() || undefined,
    entityType: debounced.entityType.trim() || undefined,
    entityId: debounced.entityId.trim() || undefined,
    actorId: /^[0-9a-f-]{36}$/i.test(debounced.actorId.trim()) ? debounced.actorId.trim() : undefined,
    page,
    pageSize: 50,
  };
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.admin.auditLogs(params),
    queryFn: () => api.admin.auditLogs(params),
    placeholderData: keepPreviousData,
  });
  const field = (key: keyof typeof filters) => (
    <Input
      placeholder={t(`admin:audit.${key}`)}
      aria-label={t(`admin:audit.${key}`)}
      value={filters[key]}
      onChange={(e) => {
        setFilters((f) => ({ ...f, [key]: e.target.value }));
        setPage(1);
      }}
    />
  );
  return (
    <div className="space-y-4">
      <PageHeader title={t('admin:nav.auditLogs')} />
      <div className="grid gap-2 sm:grid-cols-4">
        {field('action')}
        {field('entityType')}
        {field('entityId')}
        {field('actorId')}
      </div>
      {isLoading ? (
        <PageSpinner />
      ) : isError || !data ? (
        <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />
      ) : (
        <>
          <Table head={[t('admin:date'), t('admin:audit.actor'), t('admin:audit.action'), t('admin:audit.entity'), t('admin:audit.details')]}>
            {data.items.map((a) => (
              <tr key={a.id}>
                <Td className="whitespace-nowrap">{formatDate(a.createdAt, i18n.language as Language, { withTime: true })}</Td>
                <Td>{a.actor ? `${a.actor.firstName} (${t(`profile:roles.${a.actor.role}`)})` : t('admin:audit.system')}</Td>
                <Td className="font-mono text-xs">{a.action}</Td>
                <Td className="font-mono text-xs">
                  {a.entityType}
                  {a.entityId ? <span className="block text-hint">{a.entityId}</span> : null}
                </Td>
                <Td>
                  {a.metadata ? (
                    <pre className="max-w-xs overflow-x-auto text-[11px] whitespace-pre-wrap text-hint">{JSON.stringify(a.metadata, null, 1)}</pre>
                  ) : null}
                </Td>
              </tr>
            ))}
          </Table>
          <Pagination page={data.page} hasMore={data.hasMore} onChange={setPage} />
        </>
      )}
    </div>
  );
}
