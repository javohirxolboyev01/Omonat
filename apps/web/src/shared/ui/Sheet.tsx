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
      <div className="animate-fade-in absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          'animate-slide-up relative flex max-h-[88vh] w-full flex-col bg-surface shadow-xl focus:outline-none sm:max-w-lg sm:rounded-2xl',
          variant === 'sheet' ? 'rounded-t-3xl pb-safe' : 'mx-4 rounded-2xl',
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-separator px-4 py-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common:close')}
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-muted"
          >
            <CloseIcon size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer ? <div className="border-t border-separator px-4 py-3">{footer}</div> : null}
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
          <button type="button" onClick={onCancel} className="min-h-11 flex-1 rounded-xl bg-muted text-[15px] font-medium">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={cn(
              'min-h-11 flex-1 rounded-xl text-[15px] font-medium text-white disabled:opacity-50',
              danger ? 'bg-red-600' : 'bg-brand',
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
