"""Test configuration. Must set environment variables before importing the app."""
import os
import tempfile
from pathlib import Path
from unittest.mock import patch

TEST_ROOT = Path(tempfile.mkdtemp(prefix="campus-lost-found-tests-"))

os.environ["DATABASE_URL"] = f"sqlite:///{(TEST_ROOT / 'test.db').as_posix()}"
os.environ["UPLOAD_DIR"] = str(TEST_ROOT / "uploads")
os.environ["SECRET_KEY"] = "test-secret-key-that-is-long-enough-for-tests"
os.environ["MODERATION_ENABLED"] = "true"
os.environ["ADMIN_EMAILS"] = "admin@test.edu"
os.environ["FIREBASE_PROJECT_ID"] = ""
os.environ["FIREBASE_CREDENTIALS"] = ""
os.environ["CORS_ORIGINS"] = "http://localhost:5173"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

ADMIN_EMAIL = "admin@test.edu"


def fake_verify_firebase_token(id_token: str, **kwargs) -> dict:
    """Decode the lightweight test tokens used by the suite."""
    parts = id_token.split("|")
    if len(parts) != 3 or parts[0] not in ("test", "unverified"):
        raise ValueError("invalid test token")
    kind, email, name = parts
    return {
        "uid": f"uid-{email}",
        "email": email,
        "email_verified": kind == "test",
        "name": name,
    }


@pytest.fixture(scope="session", autouse=True)
def mock_firebase():
    with patch("app.routers.auth.verify_firebase_token", new=fake_verify_firebase_token):
        yield


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def admin_headers(client):
    response = client.post(
        "/api/auth/firebase",
        json={"id_token": f"test|{ADMIN_EMAIL}|Test Administrator"},
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}
