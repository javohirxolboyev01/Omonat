import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '@/shared/api';
import { ErrorBoundary, Toaster } from '@/shared/ui';
import { AuthGate } from '@/features/authentication';

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <Toaster />
        <AuthGate>{children}</AuthGate>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
