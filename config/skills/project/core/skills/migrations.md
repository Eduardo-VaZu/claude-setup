---
name: migrations
description: How the database schema changes in this project (@@BACKEND_TITLE@@) - generate, read, apply, check. Use whenever you add, change, rename or delete anything the ORM maps (a model, a column, a type, a constraint, an index, a relation), even when it looks harmless.
---
# Migrations

The model files change only the code's mapping. The database changes only when a migration runs.
Nothing else applies a change: no auto-sync, no create-on-start.

## Every time

1. Finish the model edit.
2. `make migrate`: the database must be at the current head first, because the ORM diffs the
   models against the **live** database.
3. `make migration-generate name=<DescriptiveName>` (for example `AddFooDueDate`).
4. **Read the generated file.** The diff is honest about the schema, not about your intent.
5. `make migrate`.
6. `make migration-check`: model and migrations agree. It creates no file.

## What to check in the generated file

- **A rename comes out as drop + create** and loses the data. Rewrite it as a rename by hand.
- Column types and constraints (nullable, default, unique) are the ones you meant.
- A new not-null column on a table that may have rows has a default or a backfill.
- A type change converts the existing data (Postgres needs an explicit `USING` cast).
- Enum values match the code; renaming a value needs a hand-written statement.
- Index creates and drops are intended, not churn.

## Fixed rules

- The schema changes **only** through migrations, never by syncing the models.
- The `migrations` compose service applies them before the backend starts (`make up`), and the
  integration suite applies them to `<DB_NAME>_test` before it runs.
- **A hook never generates a migration on its own.** The reminder hook only reminds: the file needs
  a descriptive name and a reader.
- Migrations run while the old version still serves: keep each one backward compatible.

## When not to migrate

Comments, docstrings, type hints that do not change the mapped column, helpers that are not columns.
When unsure, generate anyway: an empty diff tells you nothing changed (delete that file).
