import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { createQueryClient } from '@/shared/api/query-client';

// A throwaway client per test, never the app's: its cache would outlive the test. No retries,
// so a failure shows at once.
export function QueryWrapper({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

// The app's real client (so its toast handlers run), with query retries off.
export function AppQueryWrapper({ children }: { children: ReactNode }) {
  const [client] = useState(() => {
    const created = createQueryClient();
    created.setDefaultOptions({ queries: { retry: false } });
    return created;
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
