import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router';
import { DeepLinkHandler } from '@/features/authentication';
import { BottomNavigation } from '@/widgets/bottom-navigation';
import { Header } from '@/widgets/header';
import { cn } from '@/shared/lib/cn';
import { useTelegramBackButton } from '@/shared/lib/telegram';
import { ErrorBoundary, PageSpinner } from '@/shared/ui';

export const ROOT_PATHS = ['/', '/search', '/favorites', '/profile'] as const;

export function MainLayout() {
  useTelegramBackButton(ROOT_PATHS);
  const location = useLocation();
  // Payment is a focused flow: Telegram's main button is the only action, so the tab bar is hidden.
  const focused = /^\/listings\/[^/]+\/pay$/.test(location.pathname);
  return (
    <div className="min-h-[var(--app-viewport-height,100dvh)] px-safe">
      <DeepLinkHandler />
      <Header />
      <main className={cn('mx-auto max-w-2xl px-4 pt-4', focused ? 'pb-[calc(1.5rem+var(--app-safe-bottom))]' : 'pb-[calc(6.5rem+var(--app-safe-bottom))]')}>
        <ErrorBoundary key={location.pathname}>
          <Suspense fallback={<PageSpinner />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      {focused ? null : <BottomNavigation />}
    </div>
  );
}
