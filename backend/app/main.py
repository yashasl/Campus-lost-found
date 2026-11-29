"""FastAPI application entry point."""
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import models  # noqa: F401 - ensures all models are registered
from .config import settings
from .database import Base, engine
from .routers import admin, auth, claims, found_items, lost_items, notifications, users
from .services.firebase import init_firebase

logger = logging.getLogger("campus_lost_found")


def ensure_schema() -> None:
    """Apply tiny additive migrations for SQLite deployments."""
    if not settings.database_url.startswith("sqlite"):
        return
    with engine.begin() as conn:
        columns = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(users)")}
        if "firebase_uid" not in columns:
            conn.exec_driver_sql("ALTER TABLE users ADD COLUMN firebase_uid VARCHAR(255)")
        conn.exec_driver_sql(
            "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_firebase_uid ON users (firebase_uid)"
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_schema()
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
    init_firebase()
    yield


app = FastAPI(
    title=settings.app_name,
    description=(
        "A full-stack campus lost & found platform with Google (Firebase) authentication, item "
        "reporting, search, potential matching, ownership claims, notifications and an admin dashboard."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = exc.errors()
    first = errors[0] if errors else {}
    message = first.get("msg", "Some of the submitted information is invalid.")
    if message.startswith("Value error, "):
        message = message.replace("Value error, ", "", 1)
    location = [str(part) for part in first.get("loc", []) if part not in ("body", "query")]
    if location:
        message = f"{'.'.join(location)}: {message}"
    return JSONResponse(
        status_code=422,
        content={
            "detail": message,
            "errors": [
                {"loc": [str(part) for part in error.get("loc", [])], "msg": error.get("msg", "")}
                for error in errors
            ],
        },
    )


@app.get("/", tags=["Health"])
def root():
    return {
        "name": settings.app_name,
        "status": "ok",
        "docs": "/docs",
        "api": settings.api_prefix,
    }


@app.get("/api/health", tags=["Health"])
def health():
    return {"status": "healthy", "service": settings.app_name}


app.include_router(auth.router, prefix=settings.api_prefix)
app.include_router(users.router, prefix=settings.api_prefix)
app.include_router(lost_items.router, prefix=settings.api_prefix)
app.include_router(found_items.router, prefix=settings.api_prefix)
app.include_router(claims.router, prefix=settings.api_prefix)
app.include_router(notifications.router, prefix=settings.api_prefix)
app.include_router(admin.router, prefix=settings.api_prefix)

Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")
