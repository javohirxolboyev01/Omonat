import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { haptic } from '../lib/telegram';
import { Spinner } from './feedback';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-brand text-white shadow-[0_1px_0_rgba(255,255,255,0.18)_inset,0_6px_16px_-8px_rgba(15,138,95,0.7)] hover:bg-brand-strong active:bg-brand-strong',
  secondary: 'bg-muted text-fg hover:bg-[#eaeee9] active:bg-[#e3e8e2]',
  ghost: 'bg-transparent text-fg hover:bg-muted active:bg-muted',
  outline: 'border border-separator bg-surface text-fg hover:bg-muted active:bg-muted',
  danger: 'border border-danger/30 bg-surface text-danger hover:bg-danger/5 active:bg-danger/10',
};

const SIZES: Record<Size, string> = {
  sm: 'min-h-10 px-3.5 text-sm rounded-xl',
  md: 'min-h-12 px-4 text-[15px] rounded-2xl',
  lg: 'min-h-14 px-5 text-base rounded-2xl',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  block?: boolean;
  leftIcon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, block, leftIcon, className, children, disabled, type = 'button', onClick, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={(e) => {
        haptic.impact(variant === 'primary' ? 'medium' : 'light');
        onClick?.(e);
      }}
      className={cn(
        'pressable inline-flex items-center justify-center gap-2 font-semibold tracking-[-0.01em] select-none',
        'disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none',
        VARIANTS[variant],
        SIZES[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner size={18} /> : leftIcon}
      {children}
    </button>
  );
});

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  badge?: number;
}

export function IconButton({ label, badge, className, children, type = 'button', onClick, ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      onClick={(e) => {
        haptic.selection();
        onClick?.(e);
      }}
      className={cn(
        'pressable relative inline-flex h-11 w-11 items-center justify-center rounded-full text-fg hover:bg-muted active:bg-[#e8ece7] disabled:opacity-50',
        className,
      )}
      {...rest}
    >
      {children}
      {badge ? (
        <span className="absolute top-1 right-1 min-w-[18px] rounded-full bg-danger px-1 text-center text-[11px] leading-[18px] font-semibold text-white ring-2 ring-white">
          {badge > 99 ? '99+' : badge}
        </span>
      ) : null}
    </button>
  );
}
