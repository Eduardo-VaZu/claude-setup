## This ORM: TypeORM

- **Files that trigger it:** `backend/src/persistency/models/**/*.entity.ts`.
- **Commands** (through make, in the backend container; each `pnpm migration:*` runs `nest build` first,
  because the CLI loads `dist/config/database/data-source.js`):

| Make target | Runs |
|---|---|
| `make migrate` | `pnpm migration:run` |
| `make migration-generate name=AddFoo` | `pnpm migration:run && pnpm migration:generate src/migrations/AddFoo` |
| `make migration-check` | `pnpm migration:run && pnpm migration:check` (`migration:generate --check`) |
| revert one | `docker compose run --rm backend pnpm migration:revert` |
| list | `docker compose run --rm backend pnpm migration:show` |

- **Where:** `backend/src/migrations/<timestamp>-<Name>.ts`.
- **How it sees an entity:** the glob `persistency/models/*.entity.{ts,js}` in `data-source.options.ts`.
  An entity outside it is invisible.

### Traps of TypeORM

- **A rename is always drop + create**: no rename detection. Rewrite it with `queryRunner.renameColumn`
  (or `ALTER TABLE ... RENAME COLUMN`) before running it.
- **`migration:generate` with no change exits with an error** ("No changes in database schema were
  found"): that is the answer, not a failure of the tool.
- **Enum value renames** need `ALTER TYPE ... RENAME VALUE` by hand.
- `synchronize` and `migrationsRun` stay `false`; the `migrations` service applies them.
