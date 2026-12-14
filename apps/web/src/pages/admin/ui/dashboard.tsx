import { useQuery } from '@tanstack/react-query';
import type { Language } from '@topdim/constants';
import { useTranslation } from 'react-i18next';
import { api, errorMessage, qk } from '@/shared/api';
import { formatMoney } from '@/shared/lib/format';
import { Card, ErrorState, Notice, PageHeader, PageSpinner, Section } from '@/shared/ui';
import { StatTile, Table, Td } from './shared';

export function AdminDashboardPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const dash = useQuery({ queryKey: qk.admin.dashboard, queryFn: () => api.admin.dashboard(), refetchInterval: 60_000 });
  const analytics = useQuery({ queryKey: qk.admin.analytics, queryFn: () => api.admin.analytics() });

  if (dash.isLoading) return <PageSpinner />;
  if (dash.isError || !dash.data) return <ErrorState message={errorMessage(dash.error, t)} onRetry={() => void dash.refetch()} />;
  const d = dash.data;

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin:nav.dashboard')} />
      {d.paidRejectedListings > 0 ? <Notice tone="warning">{t('admin:paidRejectedNote', { count: d.paidRejectedListings })}</Notice> : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label={t('admin:stats.pendingModeration')} value={d.listings.pendingModeration} tone={d.listings.pendingModeration ? 'warning' : undefined} />
        <StatTile label={t('admin:stats.unmoderatedActive')} value={d.listings.unmoderatedActive} />
        <StatTile
          label={t('admin:stats.paymentsToReview')}
          value={d.payments.pendingReviewCount}
          tone={d.payments.pendingReviewCount ? 'warning' : undefined}
        />
        <StatTile label={t('admin:stats.openReports')} value={d.reports.open} tone={d.reports.open ? 'danger' : undefined} />
        <StatTile label={t('admin:stats.activeListings')} value={d.listings.active} />
        <StatTile label={t('admin:stats.lostListings')} value={d.listings.byType.LOST} />
        <StatTile label={t('admin:stats.foundListings')} value={d.listings.byType.FOUND} />
        <StatTile label={t('admin:stats.resolved')} value={d.listings.resolved} />
        <StatTile label={t('admin:stats.matches')} value={`${d.matches.confirmed} / ${d.matches.total}`} />
        <StatTile label={t('admin:stats.users')} value={d.users.total} />
        <StatTile label={t('admin:stats.newUsers')} value={d.users.newLast7Days} />
        <StatTile label={t('admin:stats.revenue7d')} value={formatMoney(d.payments.paidLast7DaysUzs, lang)} />
        <StatTile label={t('admin:stats.failedPayments')} value={d.payments.failedLast7Days} tone={d.payments.failedLast7Days ? 'warning' : undefined} />
      </div>

      {analytics.data ? (
        <>
          <Section title={t('admin:analytics.daily')}>
            <Card>
              <DailyChart data={analytics.data.daily} />
              <p className="mt-2 text-xs text-hint">
                {t('admin:analytics.resolutionRate', { percent: Math.round(analytics.data.resolutionRate * 100) })}
              </p>
            </Card>
          </Section>
          <div className="grid gap-4 md:grid-cols-2">
            <Section title={t('admin:analytics.topCategories')}>
              <BarList items={analytics.data.topCategories.map((c) => ({ label: c.name, value: c.count }))} />
            </Section>
            <Section title={t('admin:analytics.topRegions')}>
              <BarList items={analytics.data.topRegions.map((r) => ({ label: r.name, value: r.count }))} />
            </Section>
          </div>
        </>
      ) : null}

      <Section title={t('admin:queues')}>
        <Table head={[t('admin:queue'), t('admin:waiting'), t('admin:active'), t('admin:delayed'), t('admin:failed')]}>
          {Object.entries(d.queues).map(([name, q]) => (
            <tr key={name}>
              <Td>{name}</Td>
              <Td>{q.waiting}</Td>
              <Td>{q.active}</Td>
              <Td>{q.delayed}</Td>
              <Td className={q.failed ? 'font-semibold text-danger' : undefined}>{q.failed}</Td>
            </tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}

/** Stacked daily bars (lost / found) in plain SVG. */
function DailyChart({ data }: { data: Array<{ date: string; lost: number; found: number; resolved: number }> }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...data.map((d) => d.lost + d.found));
  const w = 10;
  const gap = 4;
  const h = 120;
  return (
    <div>
      <svg
        viewBox={`0 0 ${data.length * (w + gap)} ${h}`}
        className="h-32 w-full"
        preserveAspectRatio="none"
        role="img"
        aria-label={t('admin:analytics.daily')}
      >
        {data.map((d, i) => {
          const lostH = (d.lost / max) * h;
          const foundH = (d.found / max) * h;
          const x = i * (w + gap);
          return (
            <g key={d.date}>
              <title>{`${d.date}: ${t('listing:type.LOST')} ${d.lost}, ${t('listing:type.FOUND')} ${d.found}`}</title>
              <rect x={x} y={h - lostH - foundH} width={w} height={foundH} fill="var(--found)" rx="1.5" />
              <rect x={x} y={h - lostH} width={w} height={lostH} fill="var(--lost)" rx="1.5" />
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex gap-4 text-xs">
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--lost)]" />
          {t('listing:type.LOST')}
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--found)]" />
          {t('listing:type.FOUND')}
        </span>
      </div>
    </div>
  );
}

function BarList({ items }: { items: Array<{ label: string; value: number }> }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="text-sm text-hint">{t('admin:noData')}</p>;
  return (
    <Card className="space-y-2">
      {items.map((i) => (
        <div key={i.label} className="space-y-1">
          <div className="flex justify-between text-sm">
            <span className="truncate">{i.label}</span>
            <span className="tabular-nums text-hint">{i.value}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-brand" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </Card>
  );
}
