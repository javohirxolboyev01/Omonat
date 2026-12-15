import { useMemo, useState, type ReactNode } from 'react';
import type { Language } from '@omonat/constants';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/cn';
import { WEEKDAYS_SHORT, formatDate, formatMonthYear, toIsoDay, todayIso } from '../lib/format';
import { haptic } from '../lib/telegram';
import { fieldBase } from './form';
import {
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  SearchIcon,
} from './icons';
import { Sheet } from './Sheet';

/** Props FormField hands to its control. */
type FieldA11y = { id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string };

/** Looks like the other inputs, opens a sheet instead of the native picker. */
function TriggerButton({
  a11y,
  icon,
  text,
  placeholder,
  onOpen,
  onClear,
  disabled,
}: {
  a11y: FieldA11y;
  icon?: ReactNode;
  text: string | null;
  placeholder: string;
  onOpen: () => void;
  onClear?: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="relative">
      <button
        type="button"
        {...a11y}
        disabled={disabled}
        onClick={() => {
          haptic.selection();
          onOpen();
        }}
        className={cn(
          fieldBase,
          'pressable flex min-h-[52px] items-center gap-3 text-left',
          onClear && text ? 'pr-20' : 'pr-11',
        )}
      >
        {icon ? <span className="shrink-0 text-brand">{icon}</span> : null}
        <span className={cn('min-w-0 flex-1 truncate', !text && 'text-hint/80')}>
          {text ?? placeholder}
        </span>
      </button>
      {onClear && text ? (
        <button
          type="button"
          onClick={onClear}
          aria-label={t('common:clear')}
          className="absolute top-1/2 right-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-hint active:bg-separator"
        >
          <CloseIcon size={16} />
        </button>
      ) : null}
      <ChevronDownIcon
        size={18}
        className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-hint"
      />
    </div>
  );
}

export interface PickerOption {
  value: string;
  label: string;
}

/**
 * Select replacement: a field that opens a bottom sheet with a searchable list.
 * `value: null` is the empty choice, shown with `emptyLabel` at the top when given.
 */
export function PickerField({
  a11y = {},
  title,
  placeholder,
  value,
  options,
  onChange,
  emptyLabel,
  icon,
  disabled,
}: {
  a11y?: FieldA11y;
  title: string;
  placeholder: string;
  value: string | null | undefined;
  options: PickerOption[];
  onChange: (value: string | null) => void;
  /** Selectable "none" row, e.g. "Any district". */
  emptyLabel?: string;
  icon?: ReactNode;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find((o) => o.value === value) ?? null;
  const searchable = options.length > 8;

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return q ? options.filter((o) => o.label.toLocaleLowerCase().includes(q)) : options;
  }, [options, query]);

  const pick = (v: string | null) => {
    haptic.selection();
    onChange(v);
    setOpen(false);
  };

  const rows: Array<{ value: string | null; label: string }> = [
    ...(emptyLabel && !query ? [{ value: null, label: emptyLabel }] : []),
    ...filtered,
  ];

  return (
    <>
      <TriggerButton
        a11y={a11y}
        icon={icon}
        text={selected?.label ?? null}
        placeholder={emptyLabel && value == null ? emptyLabel : placeholder}
        disabled={disabled}
        onOpen={() => {
          setQuery('');
          setOpen(true);
        }}
      />
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        {searchable ? (
          <div className="sticky top-0 z-10 -mx-1 mb-2 bg-surface px-1 pb-2">
            <div className="relative">
              <SearchIcon
                size={18}
                className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-hint"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('common:search')}
                aria-label={t('common:search')}
                className={cn(fieldBase, 'min-h-12 pl-11')}
              />
            </div>
          </div>
        ) : null}
        <ul role="listbox" aria-label={title} className="space-y-1 pb-2">
          {rows.map((o) => {
            const active = o.value === (value ?? null);
            return (
              <li key={o.value ?? '__empty'}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => pick(o.value)}
                  className={cn(
                    'pressable flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-4 text-left text-[15px] transition-colors',
                    active ? 'bg-brand-soft font-semibold text-brand-strong' : 'active:bg-muted',
                    o.value === null && !active && 'text-hint',
                  )}
                >
                  <span className="min-w-0 flex-1">{o.label}</span>
                  {active ? <CheckIcon size={18} className="shrink-0 text-brand" /> : null}
                </button>
              </li>
            );
          })}
          {!rows.length ? (
            <li className="py-8 text-center text-sm text-hint">{t('common:nothingFound')}</li>
          ) : null}
        </ul>
      </Sheet>
    </>
  );
}

const parseIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};

/** Date field with the app's own calendar sheet. Values are "YYYY-MM-DD" local days. */
export function DateField({
  a11y = {},
  title,
  placeholder,
  value,
  onChange,
  min,
  max = todayIso(),
  clearable,
}: {
  a11y?: FieldA11y;
  title: string;
  placeholder?: string;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  min?: string;
  max?: string;
  clearable?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const [open, setOpen] = useState(false);
  const initial = parseIso(value || max || todayIso());
  const [view, setView] = useState({ y: initial.getFullYear(), m: initial.getMonth() });

  const inRange = (iso: string) => (!min || iso >= min) && (!max || iso <= max);
  const pick = (iso: string) => {
    if (!inRange(iso)) return;
    haptic.selection();
    onChange(iso);
    setOpen(false);
  };
  const shift = (delta: number) => {
    haptic.selection();
    setView(({ y, m }) => {
      const d = new Date(y, m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };

  const today = todayIso();
  const yesterday = toIsoDay(new Date(Date.now() - 86400000));
  const first = new Date(view.y, view.m, 1);
  const lead = (first.getDay() + 6) % 7; // Monday-first grid
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells: Array<string | null> = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, i) => toIsoDay(new Date(view.y, view.m, i + 1))),
  ];
  const monthStart = toIsoDay(first);
  const monthEnd = toIsoDay(new Date(view.y, view.m, days));
  const canPrev = !min || min < monthStart;
  const canNext = !max || max > monthEnd;

  return (
    <>
      <TriggerButton
        a11y={a11y}
        icon={<CalendarIcon size={18} />}
        text={value ? formatDate(value, lang) : null}
        placeholder={placeholder ?? t('common:selectDate')}
        onClear={clearable ? () => onChange(null) : undefined}
        onOpen={() => {
          const d = parseIso(value || max || today);
          setView({ y: d.getFullYear(), m: d.getMonth() });
          setOpen(true);
        }}
      />
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <div className="space-y-4 pb-2">
          <div className="flex gap-2">
            {[
              { iso: today, label: t('common:today') },
              { iso: yesterday, label: t('common:yesterday') },
            ]
              .filter((q) => inRange(q.iso))
              .map((q) => (
                <button
                  key={q.iso}
                  type="button"
                  onClick={() => pick(q.iso)}
                  className={cn(
                    'pressable min-h-10 rounded-full px-4 text-sm font-semibold',
                    value === q.iso ? 'bg-brand text-white' : 'bg-brand-soft text-brand-strong',
                  )}
                >
                  {q.label}
                </button>
              ))}
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => shift(-1)}
              disabled={!canPrev}
              aria-label={t('common:previous')}
              className="pressable flex h-10 w-10 items-center justify-center rounded-full bg-muted disabled:opacity-30"
            >
              <ChevronLeftIcon size={18} />
            </button>
            <p className="text-[16px] font-bold" aria-live="polite">
              {formatMonthYear(view.y, view.m, lang)}
            </p>
            <button
              type="button"
              onClick={() => shift(1)}
              disabled={!canNext}
              aria-label={t('common:next')}
              className="pressable flex h-10 w-10 items-center justify-center rounded-full bg-muted disabled:opacity-30"
            >
              <ChevronRightIcon size={18} />
            </button>
          </div>

          <div
            className="grid grid-cols-7 gap-1 text-center"
            role="grid"
            aria-label={formatMonthYear(view.y, view.m, lang)}
          >
            {WEEKDAYS_SHORT[lang].map((w, i) => (
              <span
                key={w}
                className={cn('pb-1 text-xs font-semibold text-hint', i >= 5 && 'text-danger/70')}
              >
                {w}
              </span>
            ))}
            {cells.map((iso, i) => {
              if (!iso) return <span key={`e${i}`} />;
              const enabled = inRange(iso);
              const selected = iso === value;
              const isToday = iso === today;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={!enabled}
                  aria-pressed={selected}
                  aria-label={formatDate(iso, lang)}
                  onClick={() => pick(iso)}
                  className={cn(
                    'pressable mx-auto flex aspect-square w-full max-w-11 items-center justify-center rounded-full text-[15px] tabular-nums transition-colors',
                    selected
                      ? 'bg-brand font-bold text-white shadow-[0_6px_16px_-6px_rgba(15,138,95,0.7)]'
                      : isToday
                        ? 'font-bold text-brand ring-2 ring-brand/40 ring-inset'
                        : 'active:bg-muted',
                    !enabled && 'text-hint/40',
                  )}
                >
                  {Number(iso.slice(8))}
                </button>
              );
            })}
          </div>
        </div>
      </Sheet>
    </>
  );
}
