import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

type Tone = 'neutral' | 'brand' | 'lost' | 'found' | 'danger' | 'warning' | 'success';

const TONES: Record<Tone, string> = {
  neutral: 'bg-muted text-hint',
  brand: 'bg-gold-soft text-[#8a6a1f]',
  lost: 'bg-lost-soft text-lost',
  found: 'bg-found-soft text-found',
  danger: 'bg-danger/10 text-danger',
  warning: 'bg-lost-soft text-lost',
  success: 'bg-found-soft text-found',
};

export function Badge({ tone = 'neutral', icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-[3px] text-[11px] leading-none font-bold tracking-wide whitespace-nowrap', TONES[tone], className)}>
      {icon}
      {children}
    </span>
  );
}
