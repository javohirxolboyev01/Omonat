import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { getWebApp, isInTelegram } from './telegram';

/** Shows Telegram's native back button on every screen except the root tabs. */
export function useTelegramBackButton(rootPaths: readonly string[]): void {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const app = getWebApp();
    if (!app || !isInTelegram()) return;
    const isRoot = rootPaths.includes(location.pathname);
    const onBack = () => {
      // history.state.idx is set by React Router; 0 means we were opened directly (deep link).
      const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
      if (idx > 0) navigate(-1);
      else navigate('/', { replace: true });
    };
    if (isRoot) {
      app.BackButton.hide();
      return;
    }
    app.BackButton.show();
    app.BackButton.onClick(onBack);
    return () => {
      app.BackButton.offClick(onBack);
    };
  }, [location.pathname, navigate, rootPaths]);
}

export interface MainButtonOptions {
  text: string;
  onClick: () => void;
  visible?: boolean;
  disabled?: boolean;
  loading?: boolean;
}

/**
 * Drives Telegram's MainButton. Returns true when the native button is in use,
 * so the caller can hide its in-page fallback button.
 */
export function useMainButton({ text, onClick, visible = true, disabled = false, loading = false }: MainButtonOptions): boolean {
  const handler = useRef(onClick);
  handler.current = onClick;
  const native = isInTelegram();

  useEffect(() => {
    const app = getWebApp();
    if (!app || !native) return;
    const btn = app.MainButton;
    const cb = () => handler.current();
    btn.onClick(cb);
    return () => {
      btn.offClick(cb);
      btn.hideProgress();
      btn.hide();
    };
  }, [native]);

  useEffect(() => {
    const app = getWebApp();
    if (!app || !native) return;
    const btn = app.MainButton;
    btn.setText(text);
    if (visible) btn.show();
    else btn.hide();
    if (disabled || loading) btn.disable();
    else btn.enable();
    if (loading) btn.showProgress(false);
    else btn.hideProgress();
  }, [native, text, visible, disabled, loading]);

  return native;
}
