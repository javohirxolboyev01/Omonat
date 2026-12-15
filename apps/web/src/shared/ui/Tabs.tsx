import { cn } from '../lib/cn';
import { haptic } from '../lib/telegram';

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
}: {
  tabs: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl bg-muted p-1">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => {
              if (!active) haptic.selection();
              onChange(tab.value);
            }}
            className={cn(
              'pressable min-h-10 flex-1 shrink-0 rounded-xl px-3.5 text-sm font-semibold whitespace-nowrap',
              active ? 'bg-surface text-brand-strong shadow-[0_1px_3px_rgba(20,35,28,0.12)]' : 'text-hint',
            )}
          >
            {tab.label}
            {tab.count ? <span className="ml-1 text-xs text-hint">{tab.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
