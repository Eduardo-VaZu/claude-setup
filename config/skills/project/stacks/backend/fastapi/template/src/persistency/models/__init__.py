"""Every model is imported here: Alembic reads this metadata, and a model it never imports
does not exist for autogenerate (the migration comes out empty)."""

from sqlmodel import SQLModel

metadata = SQLModel.metadata

__all__ = ["metadata"]
