"""Runtime configuration. Everything overridable by environment variable."""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings:
    PROJECT_NAME: str = "Oona"
    API_V1: str = "/api/v1"

    # SQLite by default so the project runs with zero setup; point at Postgres in deployment.
    DATABASE_URL: str = os.getenv("OONA_DATABASE_URL", f"sqlite:///{BACKEND_DIR / 'oona.db'}")

    SECRET_KEY: str = os.getenv("OONA_SECRET_KEY", "dev-only-not-for-production")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("OONA_TOKEN_MINUTES", "60480"))  # 6 weeks

    CORS_ORIGINS: list[str] = os.getenv(
        "OONA_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")

    MEDIA_DIR: Path = Path(os.getenv("OONA_MEDIA_DIR", str(BACKEND_DIR / "media")))


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    s.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    return s


settings = get_settings()
