import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

const messageOf = (error: Error): string => error.message || 'Something went wrong.';

// Failures are reported here, once: every failed mutation, and a failed query only when it
// already had data (a first load shows its error inline). Successes are each hook's decision.
export function createQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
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
    defaultOptions: { queries: { retry: 1 } },
  });
  return client;
}

export const queryClient = createQueryClient();
