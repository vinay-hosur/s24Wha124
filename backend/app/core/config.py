from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_DATABASE_URL = "postgresql+psycopg://sahakarya:sahakarya@localhost:5432/sahakarya"


class Settings(BaseSettings):
    database_url: str = DEFAULT_DATABASE_URL
    stream_api_key: str = ""
    stream_api_secret: str = ""
    frontend_origin: str = "http://localhost:5173"
    cookie_secure: bool = False
    session_ttl_hours: int = 168

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @field_validator("database_url", mode="before")
    @classmethod
    def use_local_database_for_empty_or_example_value(cls, value):
        if value is None or not str(value).strip() or str(value).strip().lower() == "your_database_url":
            return DEFAULT_DATABASE_URL
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()

