import {
  forwardRef,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/cn';
import { haptic } from '../lib/telegram';

/*
 * 16px text (no iOS zoom), a calm filled field that turns white with an emerald ring while typing,
 * and a red ring for errors. Heights are fixed so focusing never shifts the layout.
 */
export const fieldBase =
  'w-full rounded-2xl border border-transparent bg-muted px-4 text-base text-fg caret-brand placeholder:text-hint/80 transition-[background-color,border-color,box-shadow] duration-150 focus:border-brand focus:bg-surface focus:shadow-[0_0_0_4px_rgba(15,138,95,0.12)] focus:outline-none disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:bg-surface aria-[invalid=true]:shadow-[0_0_0_4px_rgba(208,52,44,0.10)]';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} className={cn(fieldBase, 'min-h-[52px]', className)} {...rest} />;
  },
);

/** "1250000" → "1 250 000" (digits only; anything else, including "-", is dropped). */
export function groupDigits(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

type MoneyInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type' | 'inputMode'
> & {
  value: number | null | undefined;
  onValueChange: (value: number | null) => void;
  /** Values above this are clamped. */
  max?: number;
};

/**
 * Whole, non-negative amount with thousands separators while typing ("1 250 000").
 * Minus signs, letters, dots and commas cannot be entered; the caret stays next to the digit being edited.
 */
export const MoneyInput = forwardRef<HTMLInputElement, MoneyInputProps>(function MoneyInput(
  { value, onValueChange, max, onKeyDown, ...rest },
  ref,
) {
  const inner = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inner.current!);
  /** Digits to the right of the caret after the last edit, restored once the formatted value renders. */
  const digitsAfterCaret = useRef<number | null>(null);
  const shown = value == null ? '' : groupDigits(String(value));

  useLayoutEffect(() => {
    const el = inner.current;
    const after = digitsAfterCaret.current;
    if (!el || after == null || document.activeElement !== el) return;
    digitsAfterCaret.current = null;
    let pos = el.value.length;
    for (let seen = 0; pos > 0 && seen < after; pos--) if (/\d/.test(el.value[pos - 1]!)) seen++;
    el.setSelectionRange(pos, pos);
  });

  return (
    <Input
      {...rest}
      ref={inner}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={shown}
      onKeyDown={(e) => {
        // Block sign/decimal/exponent keys outright so they never flash in the field.
        if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) e.preventDefault();
        onKeyDown?.(e);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        const caret = e.target.selectionStart ?? raw.length;
        digitsAfterCaret.current = raw.slice(caret).replace(/\D/g, '').length;
        const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
        if (!digits) return onValueChange(null);
        const n = Number(digits);
        onValueChange(max != null ? Math.min(n, max) : n);
      }}
    />
  );
});

/** "901234567" → "90 123 45 67" (Uzbek mobile number without the +998 country code). */
export function groupUzPhone(local: string): string {
  return [local.slice(0, 2), local.slice(2, 5), local.slice(5, 7), local.slice(7, 9)].filter(Boolean).join(' ');
}

/** "+998901234567" → "+998 90 123 45 67". */
export function formatUzPhone(full: string): string {
  return full.startsWith('+998') ? `+998 ${groupUzPhone(full.slice(4))}` : full;
}

type PhoneInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'inputMode'> & {
  /** Full number ("+998901234567") or null while empty. */
  value: string | null | undefined;
  onValueChange: (value: string | null) => void;
};

/**
 * Uzbek phone number: "+998" is fixed in front, the user types only the 9 digits ("90 123 45 67").
 * A pasted full number ("+998 90 123-45-67", "998901234567") is accepted too.
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  { value, onValueChange, className, ...rest },
  ref,
) {
  const local = value?.startsWith('+998') ? value.slice(4) : '';
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-base font-medium text-fg" aria-hidden>
        +998
      </span>
      <Input
        {...rest}
        ref={ref}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="90 123 45 67"
        className={cn('pl-[4.25rem] tracking-wide', className)}
        value={groupUzPhone(local)}
        onChange={(e) => {
          let digits = e.target.value.replace(/\D/g, '');
          if (digits.length > 9 && digits.startsWith('998')) digits = digits.slice(3);
          digits = digits.slice(0, 9);
          onValueChange(digits ? `+998${digits}` : null);
        }}
      />
    </div>
  );
});

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, rows = 4, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(fieldBase, 'resize-none py-3.5 leading-relaxed', className)}
      {...rest}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...rest }, ref) {
    return (
      <select
        ref={ref}
        className={cn(fieldBase, 'min-h-[52px] appearance-none bg-[length:16px] pr-10', className)}
        {...rest}
      >
        {children}
      </select>
    );
  },
);

export interface FormFieldProps {
  label: ReactNode;
  /** i18n key (e.g. "validation:tooShort") or plain message. */
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  children: (props: {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby'?: string;
  }) => ReactNode;
}

/** Label + control + hint/error, with correct aria wiring. */
export function FormField({ label, error, hint, required, children }: FormFieldProps) {
  const id = useId();
  const { t } = useTranslation();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block px-1 text-sm font-semibold text-fg/90">
        {label}
        {required ? <span className="text-danger"> *</span> : null}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy })}
      {error ? (
        <p
          id={`${id}-error`}
          className="animate-fade-in px-1 text-[13px] font-medium text-danger"
          role="alert"
        >
          {error.includes(':') ? t(error, { defaultValue: t('validation:invalid') }) : error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="px-1 text-[13px] leading-snug text-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-h-12 items-center gap-3">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block text-[15px]">
          {label}
        </label>
        {description ? <p className="text-xs text-hint">{description}</p> : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => {
          haptic.selection();
          onChange(!checked);
        }}
        className={cn(
          'relative h-8 w-[52px] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50',
          checked ? 'bg-brand' : 'bg-[#dfe4de]',
        )}
      >
        <span
          className={cn(
            'absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transition-transform duration-200',
            checked && 'translate-x-5',
          )}
        />
      </button>
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          haptic.selection();
          onChange(e.target.checked);
        }}
        className="h-[22px] w-[22px] shrink-0 rounded-md accent-[var(--brand)]"
      />
      <span>{label}</span>
    </label>
  );
}

export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<{ value: T; label: string }>;
  value: T | undefined;
  onChange: (v: T | undefined) => void;
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              haptic.selection();
              onChange(active ? undefined : o.value);
            }}
            className={cn(
              'pressable min-h-10 rounded-full border px-4 text-sm font-medium',
              active
                ? 'border-brand bg-brand text-white shadow-[0_4px_12px_-6px_rgba(15,138,95,0.8)]'
                : 'border-separator bg-surface text-fg hover:bg-muted',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
