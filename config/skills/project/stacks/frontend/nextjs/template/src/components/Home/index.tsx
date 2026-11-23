'use client';

import { useHealthQuery } from './hooks/use-health-queries';

// JSX only: the state comes from the hook.
export function Home() {
  const health = useHealthQuery();
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-2 p-8">
      <h1 className="text-2xl font-semibold">@@PROJECT@@</h1>
      <p role="status">
        Backend:{' '}
        {health.isPending ? 'checking…' : health.isError ? 'unreachable' : health.data.status}
      </p>
    </main>
  );
}
