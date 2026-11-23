import { environmentManager, MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

const messageOf = (error: Error): string => error.message || 'Something went wrong.';

// Failures are reported here, once: every failed mutation, and a failed query only when it
// already had data (a first load shows its error inline). Successes are each hook's decision.
function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (query.state.data !== undefined) toast.error(messageOf(error));
      },
    }),
    mutationCache: new MutationCache({
      onError: (error) => {
        toast.error(messageOf(error));
      },
    }),
    defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
  });
}

let browserClient: QueryClient | undefined;

// A new client per request on the server (a shared one would leak cache between users), one
// for the whole session in the browser.
export function getQueryClient(): QueryClient {
  if (environmentManager.isServer()) return createQueryClient();
  browserClient ??= createQueryClient();
  return browserClient;
}
