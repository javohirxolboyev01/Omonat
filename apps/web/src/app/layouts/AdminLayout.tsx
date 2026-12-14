import { Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NavLink, Outlet, useLocation } from 'react-router';
import { UserRole } from '@topdim/constants';
import { useTranslation } from 'react-i18next';
import { RequireRole } from '../guards/RequireRole';
import { isAdmin, useCurrentUser } from '@/entities/user';
import { api, qk } from '@/shared/api';
import { cn } from '@/shared/lib/cn';
import { useTelegramBackButton } from '@/shared/lib/telegram';
import { ErrorBoundary, LogoMark, PageSpinner } from '@/shared/ui';

const NAV = [
  { to: '/admin', key: 'dashboard', end: true },
  { to: '/admin/moderation', key: 'moderation' },
  { to: '/admin/listings', key: 'listings' },
  { to: '/admin/reports', key: 'reports' },
  { to: '/admin/users', key: 'users' },
  { to: '/admin/payments', key: 'payments', admin: true },
  { to: '/admin/categories', key: 'categories', admin: true },
  { to: '/admin/regions', key: 'regions', admin: true },
  { to: '/admin/policies', key: 'policies', admin: true },
  { to: '/admin/settings', key: 'settings', admin: true },
  { to: '/admin/audit-logs', key: 'auditLogs', admin: true },
] as const;

export function AdminLayout() {
  const { t } = useTranslation();
  useTelegramBackButton([]);
  const user = useCurrentUser();
  const location = useLocation();
  const admin = isAdmin(user);
  const dashboard = useQuery({ queryKey: qk.admin.dashboard, queryFn: () => api.admin.dashboard(), enabled: admin, refetchInterval: 60_000 });
  const badges: Partial<Record<string, number>> = {
    payments: dashboard.data?.payments.pendingReviewCount,
    moderation: dashboard.data?.listings.pendingModeration,
    reports: dashboard.data?.reports.open,
  };
  return (
    <RequireRole role={UserRole.MODERATOR}>
      <div className="min-h-screen pt-safe px-safe">
        <header className="sticky top-0 z-30 border-b border-separator bg-bg/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
            <NavLink to="/" className="flex items-center gap-2" aria-label={t('common:home')}>
              <LogoMark size={28} />
              <span className="font-bold">{t('admin:title')}</span>
            </NavLink>
          </div>
          <nav aria-label={t('admin:title')} className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2">
            {NAV.filter((n) => !('admin' in n) || admin).map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={'end' in n}
                className={({ isActive }) =>
                  cn('min-h-9 shrink-0 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap', isActive ? 'bg-brand text-white' : 'bg-muted')
                }
              >
                {t(`admin:nav.${n.key}`)}
                {badges[n.key] ? (
                  <span className="ml-1.5 rounded-full bg-danger px-1.5 text-[11px] font-semibold text-white" aria-label={t('admin:pendingCount', { count: badges[n.key] })}>
                    {badges[n.key]}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-4 pb-safe">
          <ErrorBoundary key={location.pathname}>
            <Suspense fallback={<PageSpinner />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </RequireRole>
  );
}
