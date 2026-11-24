---
name: frontend-structure
description: Where each frontend file goes in this project (@@FRONTEND_TITLE@@) - folder per component, apis/ and hooks/, shared transport, routes, UI primitives, tests. Use when adding or changing a component, an API call, a data hook, a route or a UI primitive.
---
# Frontend structure

Role: architect. Where files go and their shape. The process (tests first, root cause, refactor)
comes from `ub-mode`; the size of the change comes from the request.

`Foo` stands for any feature: replace the noun, keep the shape.

## One folder per component

```
components/<Component>/
  index.tsx            JSX and composition only; reads one hook
  apis/                <feature>.contract.ts (Zod schemas) + <feature>.api.ts (the calls) + index.ts
  hooks/               <feature>.keys.ts + use-<feature>-queries.ts / use-<feature>-mutations.ts + index.ts
  constants/           only values two or more files below share
  components/<Child>/  the same shape, recursively
  tests/<Component>.unit-test.tsx
```

The folder, not a suffix, groups a component with everything only it uses.

## Rules

- **The component holds no logic.** State, effects, derived values and handlers live in `hooks/`.
- **`apis/` is domain, `shared/api/` is transport.** The transport owns fetch, timeout and the
  error shape, knows no domain, and validates each response against the schema the caller passes.
- **Cache keys live in `hooks/`**, so `apis/` never imports the data-fetching library.
- **A child used by one feature lives inside it.** It moves to `src/components/<Name>/` when a
  second feature needs it. A feature never imports another feature's nested child.
- **Look before you create:** check `src/components/` and `src/components/ui/` first.
- **Plain exported functions**, never an object grouping methods (`listFoos()`, not `fooApi.list()`).
- **A hook used by one component lives inside it**; it moves up when a second one needs it.
- **Barrels.** `apis/`, `hooks/` and `shared/api`, `shared/config` (and `shared/router` if the stack
  has one) have an `index.ts`. Outside the folder, import through it; inside, by file. Keys and
  tests are not re-exported.
- **No repeated markup, styling or logic.** The second time the same element with the same classes,
  JSX block, test helper or hook body appears, extract it. Buttons, inputs and textareas go to
  `ui/Button`, `ui/Input`, `ui/Textarea`; test stubs to `src/test/`; helpers two features share to
  `shared/lib/`. Search for a repeated `className` string or JSX shape before adding a raw
  `<button>`, `<input>` or `<textarea>`. Use a native element only when no primitive fits (today,
  the checkbox).

## Errors and toasts

- Failed mutations are reported once, centrally, by the query client. A failed query toasts only
  when it already had data; on a first load the component shows the error inline.
- Success is never automatic: the mutation hook's `onSuccess` decides, and it returns the
  `invalidateQueries` promise so the mutation waits for the refetch.
- No component calls the toast function directly.

## `components/ui/`

One folder per primitive, named after what it exports (`sonner.tsx` becomes `ui/Toaster/`), with
`constants/` for variants and `components/<Part>/` for compound parts. The shadcn CLI writes flat
files: take each one apart by hand and never leave the flat file beside the folder, or it shadows
the folder version with nothing reporting it. `ui/**` is outside lint.

## Contracts

The schemas in `apis/<feature>.contract.ts` are copied by hand from the backend's contracts. Change
both in the same commit. Only the schemas cross over, never the backend's classes.

## Tests

- `tests/<Component>.unit-test.tsx` beside the component, named after it (never `index.unit-test`).
- `src/test/` holds harnesses, not tests: a throwaway query client per test, wrappers, stubs.
- A mocked response must match the contract the client validates.

## Adding `Foo`

This list says which files `Foo` needs, not the order of work: the order comes from `ub-mode`
(the failing test first).

1. The route file: routing only, it renders `<Foo />`.
2. `components/Foo/apis/foo.contract.ts` mirrored from the backend, `foo.api.ts` and `index.ts`.
3. `components/Foo/hooks/foo.keys.ts`, the query and mutation hooks and `index.ts` (keys stay out).
4. `components/Foo/index.tsx`, then `tests/Foo.unit-test.tsx`.
5. Children as `components/Foo/components/<Child>/`, same shape.

## Review checklist

- Does every component's `index.tsx` hold JSX only?
- Do `apis/` files avoid the data-fetching library?
- Does every child live at the narrowest level that uses it?
- Are the contracts identical to the backend's?
- Is every `ui/` primitive a folder, with no flat file beside it?
- Does each test file sit in `tests/` named after its component?
- Is any `className` string, JSX shape, helper or hook body repeated, or a raw `<button>`/`<input>`/`<textarea>` used where a `ui/` primitive exists?
- Do imports from outside `apis/`, `hooks/` and `shared/*` go through their `index.ts`?
