"""The environment, validated once. Compose passes every variable: nothing reads a .env file."""

from functools import lru_cache
from typing import Annotated, Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # validate_default makes a missing DATABASE_URL fail here, at startup, with its name.
    model_config = SettingsConfigDict(env_file=None, extra="ignore", validate_default=True)

    database_url: Annotated[str, Field(min_length=1)] = ""
    log_level: Literal["debug", "info", "warning", "error"] = "info"


@lru_cache
def get_settings() -> Settings:
    return Settings()
