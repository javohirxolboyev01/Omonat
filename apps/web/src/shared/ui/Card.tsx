import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-2xl bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]', className)} {...rest} />;
}

export function Section({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('space-y-3', className)}>
      {title || action ? (
        <div className="flex items-center justify-between gap-2 px-1">
          {title ? <h2 className="text-[17px] font-semibold">{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-1 pb-1">
      <div className="min-w-0">
        <h1 className="text-xl font-bold">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-sm text-hint">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function ListRow({
  icon,
  label,
  description,
  trailing,
  onClick,
  danger,
}: {
  icon?: ReactNode;
  label: ReactNode;
  description?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  danger?: boolean;
}) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left',
        onClick && 'transition hover:bg-muted',
        danger && 'text-danger',
      )}
    >
      {icon ? <span className={cn('shrink-0', danger ? 'text-danger' : 'text-brand')}>{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]">{label}</span>
        {description ? <span className="block text-xs text-hint">{description}</span> : null}
      </span>
      {trailing}
    </Comp>
  );
}
