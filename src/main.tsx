import { useHttp } from '@/services/httpTransport';
import { useClientSession } from '@/features/auth/sessionStore';
import { restoreSession } from '@/features/auth/httpSession';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '@/app/App';
import { MarketProvider } from '@/features/markets/MarketProvider';
import '@/styles/global.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000
    }
  }
});

async function start() {
  if (useHttp) {
    const session = await restoreSession().catch(() => null);
    if (session) useClientSession.getState().signIn(session);
    else useClientSession.getState().signOut();
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <MarketProvider>
          <App />
        </MarketProvider>
      </QueryClientProvider>
    </StrictMode>
  );
}
void start();
