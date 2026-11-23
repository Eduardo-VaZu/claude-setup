"""The only module that knows both a port and its adapter: FastAPI dependencies bind them."""

from src.config.database import get_engine
from src.persistency.checks.database.database_check import DatabaseCheck
from src.persistency.checks.database.database_check_adapter import DatabaseCheckAdapter


def database_check() -> DatabaseCheck:
    return DatabaseCheckAdapter(get_engine())
