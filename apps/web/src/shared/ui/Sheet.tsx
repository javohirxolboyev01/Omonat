import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/cn';
import { CloseIcon } from './icons';

/** Accessible modal surface: bottom sheet on mobile, centered dialog on wide screens. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  variant = 'sheet',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  variant?: 'sheet' | 'dialog';
}) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="animate-fade-in absolute inset-0 bg-[#0b1a13]/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          'animate-slide-up relative flex max-h-[88vh] w-full flex-col bg-surface shadow-[0_-12px_40px_-12px_rgba(11,26,19,0.35)] focus:outline-none sm:max-w-lg sm:rounded-3xl',
          variant === 'sheet' ? 'rounded-t-[28px] pb-safe' : 'mx-4 rounded-3xl',
        )}
      >
        {variant === 'sheet' ? <span aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[#dfe4de] sm:hidden" /> : null}
        <div className="flex items-center justify-between gap-2 px-5 pt-3 pb-2">
          <h2 className="text-[18px] font-bold tracking-[-0.02em]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common:close')}
            className="pressable flex h-10 w-10 items-center justify-center rounded-full bg-muted text-hint active:bg-[#e3e8e2]"
          >
            <CloseIcon size={20} />
          </button>
        </div>
        <div className="flex-1 overscroll-contain overflow-y-auto px-5 py-3">{children}</div>
        {footer ? <div className="border-t border-separator px-5 py-3">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

/** Confirmation dialog for destructive or irreversible actions that need more than a native confirm. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger,
  loading,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  message?: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  return (
    <Sheet
      open={open}
      onClose={onCancel}
      title={title}
      variant="dialog"
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="pressable min-h-12 flex-1 rounded-2xl bg-muted text-[15px] font-semibold">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={cn(
              'pressable min-h-12 flex-1 rounded-2xl text-[15px] font-semibold text-white disabled:opacity-50',
              danger ? 'bg-danger' : 'bg-brand',
            )}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      {message ? <div className="text-sm leading-relaxed text-hint">{message}</div> : null}
      {children}
    </Sheet>
  );
}
