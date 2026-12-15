import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/cn';
import { AlertIcon, BoxIcon } from './icons';

export function Spinner({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={cn('animate-spin text-current', className)}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" fill="none" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function PageSpinner() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-hint" role="status">
      <Spinner size={32} />
      <span className="sr-only">{t('common:loading')}</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-muted', className)} aria-hidden="true" />;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="relative flex h-20 w-20 items-center justify-center">
        <span aria-hidden className="bg-girih absolute inset-0 rounded-full opacity-40" />
        <span className="relative flex h-14 w-14 items-center justify-center rounded-full border border-separator bg-surface text-brand">
          {icon ?? <BoxIcon />}
        </span>
      </div>
      <p className="text-[17px] font-bold">{title}</p>
      {description ? <p className="max-w-xs text-sm text-hint">{description}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center" role="alert">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-danger/10 text-danger">
        <AlertIcon />
      </div>
      <p className="text-base font-semibold">{t('common:errorTitle')}</p>
      <p className="max-w-xs text-sm text-hint">{message ?? t('errors:generic')}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="pressable min-h-12 rounded-2xl bg-muted px-5 text-[15px] font-semibold"
        >
          {t('common:retry')}
        </button>
      ) : null}
    </div>
  );
}

export function Notice({
  tone = 'info',
  children,
  icon,
}: {
  tone?: 'info' | 'warning' | 'success' | 'danger';
  children: ReactNode;
  icon?: ReactNode;
}) {
  const tones = {
    info: 'bg-brand-soft text-fg border border-brand/10',
    warning: 'bg-lost-soft text-fg',
    success: 'bg-found-soft text-fg',
    danger: 'bg-danger/10 text-fg',
  } as const;
  return (
    <div className={cn('flex gap-3 rounded-2xl p-3.5 text-sm leading-relaxed', tones[tone])} role={tone === 'danger' ? 'alert' : 'note'}>
      {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
