## This backend: FastAPI

### Stack and versions

Python @@V_PYTHON@@ with uv @@V_UV@@ · FastAPI @@V_FASTAPI@@ · SQLModel @@V_SQLMODEL@@ (SQLAlchemy async, psycopg
@@V_PSYCOPG@@) · Alembic @@V_ALEMBIC@@ · pydantic-settings @@V_PYDANTIC_SETTINGS@@ · pytest @@V_PYTEST@@ + pytest-asyncio
@@V_PYTEST_ASYNCIO@@ + httpx · ruff @@V_RUFF@@ · pyright @@V_PYRIGHT@@ (strict).

### Tree

```
backend/
  pyproject.toml              dependencies, ruff, pyright, pytest
  alembic.ini                 points Alembic at src/migrations
  src/
    main.py                   bootstrap only: create_app() registers routers and error handlers
    config/                   settings.py (pydantic-settings), database.py (engine, session)
    routers/                  foos_router.py, one per resource (plural, like the URL)
      http/                   edge mechanism: domain_error_handlers.py
      foos_contract.py        what the routes of foos read and return, when no use case owns it
    use_cases/
      foos/                   one package per group
        foo_contract.py       what several use cases share: the resource, its id
        foo_mapper.py         the only place a model becomes the public contract
        dependencies.py       FastAPI providers of this group's handlers
        create_foo/           one package per use case
          create_foo_contract.py   its input and output (Pydantic)
          create_foo_command.py    the message
          create_foo_handler.py    the handler alone
          tests/test_create_foo_contract.py
    persistency/
      models/                 foo.py; __init__.py re-exports every model (and `metadata`)
      repositories/           base_repository.py + base_repository_adapter.py
        foo/                  foo_repository.py (port) + foo_repository_adapter.py
      transactions/           unit_of_work.py (port) + unit_of_work_adapter.py + repositories.py
      checks/database/        database_check.py + database_check_adapter.py
      dependencies.py         the only module that knows a port and its adapter
    shared/domain/errors.py   DomainError, NotFoundError, ConflictError, BusinessRuleError
    migrations/               env.py, versions/
  tests/integration/          conftest.py, test_<resource>_router.py
```

`repositories/`, `transactions/` and `use_cases/` do not exist yet: the first resource creates them.

### Barrels

A package's `__init__.py` re-exports its public API with an `__all__`. Outside the package, import
through it (`from src.config import get_settings`); inside the package, import by file, so a
barrel never imports itself in a cycle.

| Package | Barrel exports |
|---|---|
| `use_cases/<group>/<use_case>/`, `use_cases/<group>/` | handler, command or query, contract; the group's contract, mapper |
| `config/` | `get_settings`, `Settings`, `get_engine`, `get_session` |
| `shared/domain/` | the domain errors |
| `routers/http/` | `register_domain_error_handlers` |
| `persistency/models/` | every model, plus `metadata` |
| `persistency/repositories/`, `transactions/`, `checks/` | **ports only**, never an adapter |

`persistency/dependencies.py` is the one module that imports adapters, by file, and it is not
re-exported. Every barrel has `__all__` (ruff `F401` needs it). Tests import by file.

### Names

| Thing | Name | Where |
|---|---|---|
| port / adapter | `foo_repository.py` / `foo_repository_adapter.py` (class `FooRepositoryAdapter`) | `persistency/repositories/foo/` |
| unit of work | `unit_of_work.py` / `unit_of_work_adapter.py` | `persistency/transactions/` |
| command / query / handler | `create_foo_command.py` · `list_foos_query.py` · `create_foo_handler.py` | `use_cases/foos/create_foo/` |
| contract | `create_foo_contract.py` (use case) · `foo_contract.py` (shared) | beside its users |
| router | `foos_router.py` | `routers/` |
| unit test | `tests/test_<module>.py` | beside the code |
| integration test | `test_<resource>_router.py` | `tests/integration/` |

### Base classes

Create them with the first resource. The handler receives the unit of work alone.

```python
# persistency/repositories/base_repository.py
from abc import ABC, abstractmethod
from uuid import UUID


class BaseRepository[TModel](ABC):
    @abstractmethod
    async def find_all(self) -> list[TModel]: ...

    @abstractmethod
    async def find_by_id(self, id: UUID) -> TModel | None: ...

    @abstractmethod
    async def save(self, model: TModel) -> TModel: ...
```

```python
# persistency/repositories/base_repository_adapter.py
from uuid import UUID

from sqlmodel import SQLModel, select
from sqlmodel.ext.asyncio.session import AsyncSession

from src.persistency.repositories.base_repository import BaseRepository


class BaseRepositoryAdapter[TModel: SQLModel](BaseRepository[TModel]):
    def __init__(self, session: AsyncSession, model: type[TModel]) -> None:
        self._session = session
        self._model = model

    async def find_all(self) -> list[TModel]:
        return list((await self._session.exec(select(self._model))).all())

    async def find_by_id(self, id: UUID) -> TModel | None:
        return await self._session.get(self._model, id)

    async def save(self, model: TModel) -> TModel:
        self._session.add(model)
        await self._session.flush()  # never commit here: the unit of work does
        return model
```

```python
# persistency/transactions/repositories.py
from dataclasses import dataclass

from src.persistency.repositories.foo.foo_repository import FooRepository


@dataclass(frozen=True)
class Repositories:
    foos: FooRepository  # a new repository is one more field, never a second unit of work
```

```python
# persistency/transactions/unit_of_work.py
from abc import ABC, abstractmethod
from collections.abc import Awaitable, Callable

from src.persistency.transactions.repositories import Repositories


class UnitOfWork(ABC):
    @abstractmethod
    async def execute[T](self, work: Callable[[Repositories], Awaitable[T]]) -> T: ...
```

```python
# persistency/transactions/unit_of_work_adapter.py
from collections.abc import Awaitable, Callable

from sqlmodel.ext.asyncio.session import AsyncSession

from src.persistency.repositories.foo.foo_repository_adapter import FooRepositoryAdapter
from src.persistency.transactions.repositories import Repositories
from src.persistency.transactions.unit_of_work import UnitOfWork


class UnitOfWorkAdapter(UnitOfWork):
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def execute[T](self, work: Callable[[Repositories], Awaitable[T]]) -> T:
        repositories = Repositories(foos=FooRepositoryAdapter(self._session))
        if self._session.in_transaction():  # a nested execute joins the outer transaction
            return await work(repositories)
        async with self._session.begin():
            return await work(repositories)
```

```python
# use_cases/shared/handler.py
from abc import ABC, abstractmethod


class Handler[TMessage, TResult](ABC):
    @abstractmethod
    async def handle(self, message: TMessage) -> TResult: ...
```

A query handler may read through a repository without opening a transaction; a command handler
always writes inside `unit_of_work.execute(...)`.

### Wiring

FastAPI `Depends` is the container. `persistency/dependencies.py` binds ports to adapters
(`unit_of_work(session = Depends(get_session)) -> UnitOfWork`); `use_cases/<group>/dependencies.py`
builds the group's handlers from the ports; a router declares
`handler: Annotated[CreateFooHandler, Depends(create_foo_handler)]`. Use `Annotated`, never a
`Depends(...)` default (ruff B008). `main.py` only includes routers and registers the error handlers.

### Errors to HTTP

`routers/http/domain_error_handlers.py` maps `NotFoundError` 404, `ConflictError` 409,
`BusinessRuleError` 422; anything else 500 with a generic body. FastAPI's own validation answers 422
for a malformed body: keep it, and make the frontend read 422 as invalid input. A unique-index violation is caught in the adapter (`IntegrityError`) and raised as `ConflictError`.

### Configuration

`config/settings.py` is the only reader of the environment (`get_settings()`, cached). A new variable
is a field there, a key in `.env.example` and a line in the backend's `environment:` in compose.

### Tests

- Unit: `pytest src` (`make test-unit`), files `tests/test_*.py` beside the code, no database.
- Integration: `pytest tests/integration` (`make test-int`). `conftest.py` refuses a database not
  ending in `_test`, migrates it to head, and builds the app with `create_app()`; the `client`
  fixture is an `httpx.AsyncClient` over ASGI. Clean the tables a test writes in a fixture of its own.
- One event loop for the whole run (`asyncio_default_*_loop_scope = "session"`): the engine is
  shared, and its pooled connections belong to the loop that opened them.

### Adding `Foo`, concretely

1. `persistency/models/foo.py` (`class Foo(SQLModel, table=True)`), re-exported in `models/__init__.py`.
   Every new package gets its `__init__.py` barrel with `__all__` (see Barrels).
2. `make migrate`, `make migration-generate name=AddFoo`, read it, `make migrate`.
3. `repositories/foo/` port and adapter; `foos` in `Repositories` and in `UnitOfWorkAdapter`.
4. `use_cases/foos/`: `foo_contract.py`, `foo_mapper.py`, `dependencies.py`, one package per use case,
   each with its barrel, and one for the group (never `dependencies.py` in it).
5. `routers/foos_router.py`, included in `main.py`.
6. `tests/integration/test_foos_router.py`: every route and status; unit tests for contract and mapper.
7. Mirror the contract in the frontend.

### Traps

- **A model not re-exported from `models/__init__.py`** gives an empty autogenerate.
- **A barrel that exports an adapter** lets a use case reach it by accident: ports only.
- **A package without `__all__`** fails ruff `F401` or hides what is public.
- **`Depends` in a default value** trips ruff B008; use `Annotated`.
- **The async engine is per event loop.** Never create one at import time in a test module.
- **pyright strict** reports `Unknown` types from untyped libraries: wrap them behind a typed port.
- **A file outside `src/` and `tests/`** (pyproject.toml, uv.lock) is baked into the image: `make build`.
