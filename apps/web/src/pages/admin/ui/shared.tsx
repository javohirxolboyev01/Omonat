import { useState, type ReactNode } from 'react';
import { LANGUAGE_LABELS, LANGUAGES, type Language, type LocalizedText } from '@omonat/constants';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { ConfirmDialog, FormField, Input, Textarea } from '@/shared/ui';

export function StatTile({ label, value, tone }: { label: string; value: ReactNode; tone?: 'warning' | 'danger' }) {
  return (
    <div className={cn('rounded-2xl bg-surface p-4', tone === 'warning' && 'ring-2 ring-[var(--lost)]/40', tone === 'danger' && 'ring-2 ring-danger/40')}>
      <p className="text-xs text-hint">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-surface">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-separator text-xs text-hint">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-separator">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children: ReactNode; className?: string }) {
  return <td className={cn('px-3 py-2 align-top', className)}>{children}</td>;
}

/** Collects a mandatory reason for a moderation/admin action. */
export function ReasonDialog({
  open,
  title,
  confirmLabel,
  danger,
  loading,
  required = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
  required?: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const invalid = required && reason.trim().length < 3;
  return (
    <ConfirmDialog
      open={open}
      title={title}
      danger={danger}
      loading={loading}
      confirmLabel={confirmLabel}
      cancelLabel={t('common:cancel')}
      onCancel={() => {
        setReason('');
        onCancel();
      }}
      onConfirm={() => {
        if (invalid) return;
        onConfirm(reason.trim());
        setReason('');
      }}
    >
      <FormField label={t('admin:reason')} required={required} error={invalid && reason ? 'validation:reasonRequired' : undefined}>
        {(p) => <Textarea {...p} rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />}
      </FormField>
    </ConfirmDialog>
  );
}

/** Four inputs, one per interface language. Uzbek (Latin) is required. */
export function LocalizedTextFields({
  label,
  value,
  onChange,
  multiline,
}: {
  label: string;
  value: Partial<LocalizedText>;
  onChange: (v: LocalizedText) => void;
  multiline?: boolean;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="px-1 text-sm font-medium">{label}</legend>
      {LANGUAGES.map((lang: Language) => (
        <FormField key={lang} label={<span className="text-xs text-hint">{LANGUAGE_LABELS[lang]}</span>} required={lang === 'uz-Latn'}>
          {(p) =>
            multiline ? (
              <Textarea
                {...p}
                rows={6}
                lang={lang}
                value={value[lang] ?? ''}
                onChange={(e) => onChange({ ...value, [lang]: e.target.value } as LocalizedText)}
              />
            ) : (
              <Input {...p} lang={lang} value={value[lang] ?? ''} onChange={(e) => onChange({ ...value, [lang]: e.target.value } as LocalizedText)} />
            )
          }
        </FormField>
      ))}
    </fieldset>
  );
}

/** Drops empty optional translations so the API receives only filled languages. */
export function cleanLocalized(v: Partial<LocalizedText>): LocalizedText {
  const out: Partial<LocalizedText> = {};
  for (const lang of LANGUAGES) {
    const s = v[lang]?.trim();
    if (s) out[lang] = s;
  }
  return out as LocalizedText;
}
