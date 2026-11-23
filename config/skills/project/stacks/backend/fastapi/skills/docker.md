## Backend image: Python with uv

- `tools` copies `uv` from `ghcr.io/astral-sh/uv:@@V_UV@@` into `python:@@V_PYTHON@@-slim`. The virtualenv is
  `/venv` (`UV_PROJECT_ENVIRONMENT`), outside `/app`, so the source mount never hides it, and
  `/venv/bin` is on `PATH`: commands run as `pytest`, `alembic`, `ruff`, not `uv run ...`.
- `dev` runs `uv sync --frozen --no-install-project` (all groups) and `uvicorn --reload`, which polls
  for changes (no watchfiles), so reload works through Docker Desktop.
- `prod` syncs with `--no-dev`, drops every `tests/` folder and runs as a non-root user; `migration`
  is `prod` running `alembic upgrade head`.
- `make lock` runs `uv lock` and `make add-backend pkg=x` runs `uv add --no-sync x` in
  `backend-tools`, which mounts the whole `backend/`. Then `make build`.
- Compose mounts `backend/src` and `backend/tests`. `pyproject.toml` and `uv.lock` are in the image:
  a change there needs `make build`.
- The backend's URL for SQLAlchemy is `postgresql+psycopg://...`; compose builds it from the `.env`,
  so the password is never written in a URL in a file.
