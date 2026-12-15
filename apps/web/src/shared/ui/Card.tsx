import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-3xl border border-separator bg-surface p-4', className)} {...rest} />;
}

export function Section({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('space-y-3', className)}>
      {title || action ? (
        <div className="flex items-center justify-between gap-2 px-1">
          {title ? (
            <h2 className="flex items-center gap-2 text-[18px] font-bold tracking-[-0.02em]">
              <StarMark />
              {title}
            </h2>
          ) : (
            <span />
          )}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Small gold eight-point star used as the section marker. */
export function StarMark({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={cn('shrink-0 text-gold', className)}>
      <path fill="currentColor" d="M12 1.5 22.5 12 12 22.5 1.5 12z" />
      <path fill="currentColor" d="M4.6 4.6h14.8v14.8H4.6z" />
      <circle cx="12" cy="12" r="2.6" fill="#fff" />
    </svg>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-1 pb-1">
      <div className="min-w-0">
        <h1 className="text-[22px] font-extrabold tracking-[-0.02em]">{title}</h1>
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
        'flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left',
        onClick && 'transition-colors hover:bg-muted active:bg-[#eaeee9]',
        danger && 'text-danger',
      )}
    >
      {icon ? <span className={cn('shrink-0', danger ? 'text-danger' : 'text-brand')}>{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{label}</span>
        {description ? <span className="block text-xs text-hint">{description}</span> : null}
      </span>
      {trailing}
    </Comp>
  );
}
