"""Application configuration, loaded from environment variables (.env supported)."""
from functools import lru_cache
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Hafiz Concrete API"
    environment: str = "development"  # development | production
    database_url: str = "sqlite:///./hafiz_concrete.db"

    # Security
    secret_key: str = "change-me-in-production-please-use-a-long-random-string"
    access_token_minutes: int = 60            # normal session
    remember_token_days: int = 14             # "remember me" session
    initial_admin_username: str = "admin"
    initial_admin_password: str = ""          # REQUIRED on first start (creates the admin)
    admin_recovery_key: str = ""              # secret used by the forgot-password flow

    # CORS: comma separated list of allowed front-end origins
    cors_origins: str = "http://localhost:5173"

    # Rate limits (requests per window, window seconds)
    rate_limit_login: int = 8
    rate_limit_login_window: int = 300
    rate_limit_public: int = 10
    rate_limit_public_window: int = 600

    @field_validator("database_url")
    @classmethod
    def _fix_postgres_scheme(cls, v: str) -> str:
        # Render/Supabase give "postgres://" or "postgresql://"; SQLAlchemy needs a driver name.
        if v.startswith("postgres://"):
            v = v.replace("postgres://", "postgresql+psycopg2://", 1)
        elif v.startswith("postgresql://"):
            v = v.replace("postgresql://", "postgresql+psycopg2://", 1)
        return v

    @property
    def cors_list(self) -> List[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
