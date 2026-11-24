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
  hooks/               <feature>.keys.ts + use-<feature>-queries.ts / use-<feature>-mutations.ts,
                       or one small use-<component>.ts for a child's own state; + index.ts
  constants/           only values two or more files below share
  components/<Child>/  the same shape, recursively
  tests/<Component>.unit-test.tsx
```

The folder, not a suffix, groups a component with everything only it uses.

## Keep components small

Split a component into a child under `components/<Child>/` as soon as any of these is true:

- `index.tsx` passes about 60 lines (lint stops it at 80), or its description needs an "and".
- A ternary or `&&` renders two different UIs (view and edit, loading and loaded): each branch is a child.
- A `.map` body passes about 10 lines: the body is a child.
- A hook returns more than 6 fields, or its fields serve different children: split it per child.
- The same block appears twice.

```
components/Foo/
  index.tsx                    the shell: composes the children
  apis/                        the calls and contract the children share
  hooks/                       keys, queries and mutations the children share
  components/FooHeader/        its own apis/ and hooks/: only it uses them
  components/AddFooForm/       hooks/use-add-foo.ts
  components/FooList/          hooks/use-foo-list.ts
    components/FooListSkeleton/
    components/FooItem/
      components/FooItemView/  the view branch: owns the delete
      components/EditFooForm/  the edit branch: its draft and its own update mutation
```

- **Shared data stays where the second component needs it**; what one child uses lives inside that child.
- **Each component owns the data it decides on and passes the rest down.** The parent passes an id,
  a value, or the callbacks for state siblings must agree on; never a bag of handlers.
- **A row reads its item by id from the list's cache** with `useFooQuery(id)`: a read-only observer
  (`useQuery` with the list's key, `enabled: false` and a `select` by id). Only the list query
  fetches. A plain `useQuery` per row refetches on every mount (stale data, observers added after
  the first): one extra `GET` per load and per add.
- **State two siblings must agree on lives in the parent's small hook** and goes down as props:
  `editingId` in `FooList`'s hook, passed as `editing`, `onEdit(id)` and `onClose(id)`, so only one
  row is in edit mode. Its close function ignores a row that is no longer the one edited.
- **Each component that mutates has its own mutation instance** (toggle in `FooItem`, delete in
  `FooItemView`, save in `EditFooForm`): a toggle in flight must not disable Save, and TanStack runs
  only the last `mutate` call's per-call callbacks on one observer.
- **A per-call `mutate(vars, { onSuccess })` is skipped once the component has unmounted** (the edit
  form unmounts when another row opens). What must survive an unmount goes in the mutation hook's
  `onSuccess`; a per-call callback only changes the state of a component still mounted.
- **A child may import its ancestors' shared `apis/` and `hooks/`** through their barrel, never
  another feature's nested child.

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
  JSX block, test helper or hook body appears, extract it. Buttons, inputs, textareas and skeletons go to
  `ui/Button`, `ui/Input`, `ui/Textarea`, `ui/Skeleton`; test stubs to `src/test/`; helpers two features share to
  `shared/lib/`. Search for a repeated `className` string or JSX shape before adding a raw
  `<button>`, `<input>` or `<textarea>`. Use a native element only when no primitive fits (today,
  the checkbox).
- **Lint enforces the size.** `max-lines` 80 (blanks and comments skipped) and `complexity` 10 apply
  to every component `index.tsx` and every `hooks/**/*.ts`; tests and `ui/` are out. No inline
  disables (`noInlineConfig`).

## Errors and toasts

- Failed mutations are reported once, centrally, by the query client. A failed query toasts only
  when it already had data; on a first load the component shows the error inline.
- Success is never automatic: the mutation hook's `onSuccess` decides. It fires one `toast.success`
  (English copy, e.g. "Task created") and returns the `invalidateQueries` promise so the mutation
  waits for the refetch. A failed action shows only its error toast.
- No component calls the toast function directly.
- A first load with no data shows skeleton rows (`ui/Skeleton`, hidden from assistive tech) with
  `aria-busy` on the list and a visually hidden loading text; a refetch with data shows none.

## `components/ui/`

One folder per primitive, named after what it exports (`sonner.tsx` becomes `ui/Toaster/`), with
`constants/` for variants and `components/<Part>/` for compound parts. The shadcn CLI writes flat
files: take each one apart by hand and never leave the flat file beside the folder, or it shadows
the folder version with nothing reporting it. `ui/**` is outside lint. A primitive reads theme
tokens (`bg-primary`, `bg-muted`) that the app's stylesheet must define.

## Contracts

The schemas in `apis/<feature>.contract.ts` are copied by hand from the backend's contracts. Change
both in the same commit. Only the schemas cross over, never the backend's classes.

## Tests

- `tests/<Component>.unit-test.tsx` beside the component, named after it (never `index.unit-test`).
- The parent tests what it decides (`FooList`: the list's states and which row is in edit mode); a
  child tests its own output (`EditFooForm` asserts the request and its `onClose`, not the list).
- `src/test/` holds harnesses, not tests: a throwaway query client per test, wrappers, stubs, and
  the fixtures and request mocks two test files share. Mock `sonner` once in `setup.ts`, not per file.
- A mocked response must match the contract the client validates.

## Adding `Foo`

This list says which files `Foo` needs, not the order of work: the order comes from `ub-mode`
(the failing test first).

1. The route file: routing only, it renders `<Foo />`.
2. `components/Foo/apis/foo.contract.ts` mirrored from the backend, `foo.api.ts` and `index.ts`.
3. `components/Foo/hooks/foo.keys.ts`, the query and mutation hooks and `index.ts` (keys stay out).
4. `components/Foo/index.tsx`, then `tests/Foo.unit-test.tsx`.
5. Children as `components/Foo/components/<Child>/`, same shape, each with its own small hook and test.

## Review checklist

- Does every component's `index.tsx` hold JSX only?
- Does each child read the data it decides on through its own hook, and does the parent pass only an
  id, a value, or the callbacks siblings must agree on?
- Does a row read its item by id with the read-only observer, so rows add no `GET`?
- Does each component that mutates have its own mutation instance, and does anything that must
  survive an unmount sit in the hook's `onSuccess` rather than a per-call callback?
- Do `apis/` files avoid the data-fetching library?
- Does every child live at the narrowest level that uses it?
- Are the contracts identical to the backend's?
- Is every `ui/` primitive a folder, with no flat file beside it?
- Does each test file sit in `tests/` named after its component?
- Is any `className` string, JSX shape, helper or hook body repeated, or a raw `<button>`/`<input>`/`<textarea>` used where a `ui/` primitive exists?
- Do imports from outside `apis/`, `hooks/` and `shared/*` go through their `index.ts`?
