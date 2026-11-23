'use client';

// What app/error.tsx renders when a route throws. `reset` retries the segment.
export function RouteError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-8">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <button type="button" className="self-start rounded border px-3 py-1" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
