import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

type Tone = 'neutral' | 'brand' | 'lost' | 'found' | 'danger' | 'warning' | 'success';

const TONES: Record<Tone, string> = {
  neutral: 'bg-muted text-hint',
  brand: 'bg-brand-soft text-brand-strong',
  lost: 'bg-lost-soft text-lost',
  found: 'bg-found-soft text-found',
  danger: 'bg-danger/10 text-danger',
  warning: 'bg-lost-soft text-lost',
  success: 'bg-found-soft text-found',
};

export function Badge({ tone = 'neutral', icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap', TONES[tone], className)}>
      {icon}
      {children}
    </span>
  );
}
