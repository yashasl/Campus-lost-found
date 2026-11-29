"""Application configuration loaded from environment variables / .env."""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    app_name: str = "Campus Lost & Found"
    environment: str = "development"
    api_prefix: str = "/api"

    # Security
    secret_key: str = "dev-only-secret-change-me-before-deploying-0123456789"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24  # 24 hours

    # Database / storage
    database_url: str = f"sqlite:///{(BASE_DIR / 'campus_lost_found.db').as_posix()}"
    upload_dir: str = str(BASE_DIR / "uploads")
    max_upload_size_mb: int = 5

    # CORS (comma separated)
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Behaviour
    moderation_enabled: bool = True
    require_college_email: bool = False
    college_email_domain: str = "campus.edu"

    # Firebase Authentication (Google sign-in only)
    firebase_project_id: str = ""
    firebase_credentials: str = str(BASE_DIR / "firebase-service-account.json")

    # Administrators are identified by email. Comma separated, case-insensitive.
    admin_emails: str = ""

    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def max_upload_size_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def admin_email_list(self) -> list[str]:
        return [email.strip().lower() for email in self.admin_emails.split(",") if email.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
