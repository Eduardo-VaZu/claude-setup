## This frontend: Next.js (App Router)

### Stack and versions

Next.js @@V_NEXT@@ · React @@V_REACT@@ · TanStack Query @@V_TANSTACK_REACT_QUERY@@ · Zod @@V_ZOD@@ · Tailwind @@V_TAILWINDCSS@@ +
shadcn · sonner · Vitest @@V_VITEST@@ (jsdom, Testing Library) · TypeScript @@V_TYPESCRIPT@@ · ESLint (`strictTypeChecked`,
react-hooks, `@next/next`). Next is the frontend only: the backend is its own service.

### Tree

```
frontend/src/
  app/                     routing only: layout.tsx, page.tsx, error.tsx, not-found.tsx, globals.css
    foos/page.tsx          renders <Foo />
  components/Providers/    "use client": QueryClientProvider (getQueryClient) + Toaster
  components/RouteError/   rendered by app/error.tsx; NotFound/ by app/not-found.tsx
  components/<Component>/  the shape above; Home/ is the example
  components/ui/           shadcn primitives, one folder each (Toaster/)
  shared/api/              api-client.ts, api-error.ts, query-client.ts, index.ts
  shared/config/           env.ts (NEXT_PUBLIC_* validated with Zod), index.ts
  shared/lib/utils.ts      cn(), for shadcn; helpers two features share
  test/                    setup.ts, query-wrapper.tsx
```

`app/error.tsx` and `app/not-found.tsx` are one-line re-exports; `page.tsx` renders one component.

### Server and client

- Everything is a **Server Component** by default. A component whose `index.tsx` uses state,
  effects, handlers, browser APIs or a query hook starts with `"use client"`.
- Only serializable props cross from server to client: no functions, class instances or `Date`s.
- `getQueryClient()` returns a **new client per request on the server** and **one for the session
  in the browser**: a module-level client on the server would leak cache between users.

### Calls

`apiGet(path, Schema)` prefixes `NEXT_PUBLIC_API_BASE_URL` (`/api`). In development
`next.config.ts` rewrites `/api/*` to the backend inside compose; in production the load balancer
routes `/api/*` to the backend before Next sees it. A Server Component that needs data calls the
backend by its internal URL, never a relative `/api`.

### Tests

`*.unit-test.tsx` in `tests/` beside the component (`make test-unit`, `vitest run`, config in
`vitest.config.ts`). Vitest cannot render async Server Components: test Client Components and hooks.
A component using `next/navigation` needs a mock of it in `src/test/`.

### Traps

- **A missing `"use client"`** fails at build, often pointing at the importer, not the hook.
- **`NEXT_PUBLIC_*` is fixed at build time** and must be read as `process.env.NEXT_PUBLIC_X`
  literally. A new one goes in `shared/config/env.ts`, `.env.example` and the frontend's `environment:`.
- **Reading `localStorage` or `matchMedia` during render** breaks hydration: read it in an effect.
- **`next-env.d.ts` and `.next/types` are generated** by `next typegen`, which `pnpm typecheck` and
  `pnpm lint` run first.
