## This ORM: Alembic over SQLModel

- **Files that trigger it:** `backend/src/persistency/models/**/*.py`.
- **Commands** (all through make, in the backend container):

| Make target | Runs |
|---|---|
| `make migrate` | `alembic upgrade head` |
| `make migration-generate name=AddFoo` | `alembic upgrade head && alembic revision --autogenerate -m AddFoo` |
| `make migration-check` | `alembic upgrade head && alembic check` |
| revert one | `docker compose run --rm backend alembic downgrade -1` |
| history | `docker compose run --rm backend alembic history` |

- **Where:** `backend/src/migrations/versions/`. `env.py` reads the URL from the environment
  (`DATABASE_URL`, or the test database's when the integration suite runs it) and the metadata from
  `src/persistency/models`. `backend/alembic.ini` only points at `src/migrations`; it is baked into
  the image, so a change there needs `make build`.
- **How it sees a model:** only through `models/__init__.py`. A model not imported there does not
  exist for autogenerate.
- **`alembic check`** compares the models with the migrated database and fails on any difference,
  without writing a file.

### Traps of Alembic

- **Autogenerate with no change writes an empty revision anyway.** Delete it.
- **A type change has no `postgresql_using`:** add `postgresql_using="<col>::<type>"` to the
  `alter_column` when the table may have rows.
- **Enums:** a new `StrEnum` creates a Postgres type, but adding or renaming a value needs
  `op.execute("ALTER TYPE ... ADD VALUE ...")` by hand, and the `downgrade` must drop the type.
- **A rename** comes out as `drop_column` + `add_column`: replace them with `op.alter_column(..., new_column_name=...)`.
- SQLModel's string columns render as `sqlmodel.sql.sqltypes.AutoString()`: the template imports
  `sqlmodel` for that.
