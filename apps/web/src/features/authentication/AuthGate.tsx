import { useCallback, useEffect, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ErrorCode, type Language } from '@topdim/constants';
import type { AuthResponse } from '@topdim/shared-types';
import { useTranslation } from 'react-i18next';
import { api, isApiError, qk, setReauthenticate, errorMessage } from '@/shared/api';
import { ENV, miniAppLink } from '@/shared/lib/env';
import { setLanguage } from '@/shared/lib/i18n';
import { hideSplash } from '@/shared/lib/splash';
import { getInitData } from '@/shared/lib/telegram';
import { Button, ErrorState, LogoMark, PageSpinner, ShieldIcon } from '@/shared/ui';
import { useAuthStore } from './auth-store';

class NoInitDataError extends Error {}

function readInitData(): string {
  const initData = getInitData() ?? ENV.devInitData;
  if (!initData) throw new NoInitDataError();
  return initData;
}

/**
 * Authenticates with the API using Telegram initData before rendering the app.
 * Identity is proven only by the backend's signature check — never by client-side user data.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { t } = useTranslation();
  const status = useAuthStore((s) => s.status);
  const error = useAuthStore((s) => s.error);
  const setAuth = useAuthStore((s) => s.set);

  const authenticate = useCallback(async (): Promise<AuthResponse> => {
    const res = await api.auth.telegram({ initData: readInitData() });
    qc.setQueryData(qk.me, res.user);
    await setLanguage(res.user.language as Language);
    return res;
  }, [qc]);

  const run = useCallback(async () => {
    setAuth({ status: 'loading', error: null });
    try {
      const res = await authenticate();
      setAuth({ status: 'authenticated', deepLink: res.deepLink });
    } catch (e) {
      if (e instanceof NoInitDataError) setAuth({ status: 'no-telegram' });
      else if (isApiError(e, ErrorCode.ACCOUNT_SUSPENDED)) setAuth({ status: 'suspended', error: e });
      else setAuth({ status: 'error', error: e });
    }
  }, [authenticate, setAuth]);

  useEffect(() => {
    setReauthenticate(async () => {
      try {
        await authenticate();
        return true;
      } catch {
        return false;
      }
    });
    void run();
    return () => setReauthenticate(null);
  }, [authenticate, run]);

  // The launch splash covers the first sign-in; drop it once there is something to show.
  useEffect(() => {
    if (status !== 'loading') hideSplash();
  }, [status]);

  if (status === 'authenticated') return <>{children}</>;
  if (status === 'loading') return <PageSpinner />;
  if (status === 'no-telegram') return <OpenInTelegram />;
  if (status === 'suspended') {
    return (
      <FullScreenMessage title={t('common:suspendedTitle')} description={t('common:suspendedText')}>
        <ShieldIcon size={36} />
      </FullScreenMessage>
    );
  }
  return (
    <div className="mx-auto max-w-md pt-16">
      <ErrorState message={errorMessage(error, t)} onRetry={() => void run()} />
    </div>
  );
}

function FullScreenMessage({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[80vh] max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      {children}
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="text-sm text-hint">{description}</p>
    </div>
  );
}

function OpenInTelegram() {
  const { t } = useTranslation();
  return (
    <FullScreenMessage title={t('common:openInTelegramTitle')} description={t('common:openInTelegramText')}>
      <LogoMark size={64} />
      <a href={miniAppLink()} className="w-full">
        <Button block size="lg">
          {t('common:openInTelegram')}
        </Button>
      </a>
    </FullScreenMessage>
  );
}
