import { cn } from '../lib/cn';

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
    <div role="tablist" aria-label={ariaLabel} className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-muted p-1">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              'min-h-9 shrink-0 rounded-lg px-3 text-sm whitespace-nowrap transition',
              active ? 'bg-surface font-semibold shadow-sm' : 'text-hint',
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
