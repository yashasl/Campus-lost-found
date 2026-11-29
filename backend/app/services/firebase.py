"""Firebase Admin initialization and ID-token verification."""
import json
import logging
from pathlib import Path

import firebase_admin
from firebase_admin import auth as firebase_auth, credentials

from ..config import BASE_DIR, settings

logger = logging.getLogger("campus_lost_found.firebase")

_initialized = False
_init_error: str | None = None


class FirebaseNotConfiguredError(RuntimeError):
    """Raised when Firebase Admin credentials are not available."""


def _resolved_credential_path() -> Path | None:
    raw = (settings.firebase_credentials or "").strip()
    if not raw:
        return None
    path = Path(raw).expanduser()
    if not path.is_absolute():
        path = BASE_DIR / path
    return path


def _load_credential(credential_path: Path, expected_project_id: str):
    try:
        data = json.loads(credential_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise FirebaseNotConfiguredError(
            "Firebase credentials file is not valid JSON. Download the service account key "
            '(it starts with {"type": "service_account"}) from Firebase Console -> '
            "Project settings -> Service accounts -> Generate new private key."
        ) from exc

    if not isinstance(data, dict) or data.get("type") != "service_account":
        raise FirebaseNotConfiguredError(
            "Firebase credentials file is not a service account key. "
            "Use the private key JSON, not the web app config snippet."
        )

    missing = [key for key in ("project_id", "private_key", "client_email") if not data.get(key)]
    if missing:
        raise FirebaseNotConfiguredError(
            f"Firebase credentials file is missing required fields: {', '.join(missing)}."
        )

    if expected_project_id and data["project_id"] != expected_project_id:
        raise FirebaseNotConfiguredError(
            f"Firebase credentials belong to project '{data['project_id']}', but "
            f"FIREBASE_PROJECT_ID is '{expected_project_id}'. Use a key from the same project."
        )

    try:
        return credentials.Certificate(data)
    except Exception as exc:
        raise FirebaseNotConfiguredError(
            "Firebase credentials file has an invalid private key. "
            "Re-download the service account key."
        ) from exc


def init_firebase() -> bool:
    """Initialize the Firebase Admin app once. Returns True on success."""
    global _initialized, _init_error
    if _initialized:
        return True

    try:
        try:
            firebase_admin.get_app()
        except ValueError:
            project_id = (settings.firebase_project_id or "").strip()
            options = {"projectId": project_id} if project_id else None
            credential_path = _resolved_credential_path()

            if credential_path is not None:
                if not credential_path.is_file():
                    raise FirebaseNotConfiguredError(
                        f"Firebase service account file not found at {credential_path}."
                    )
                firebase_admin.initialize_app(
                    _load_credential(credential_path, project_id), options
                )
            elif project_id:
                firebase_admin.initialize_app(options=options)
            else:
                raise FirebaseNotConfiguredError(
                    "Set FIREBASE_CREDENTIALS or FIREBASE_PROJECT_ID to enable Google sign-in."
                )
        _initialized = True
        _init_error = None
        logger.info("Firebase Admin initialized for project %s", firebase_admin.get_app().project_id)
        return True
    except Exception as exc:  # noqa: BLE001 - startup should never crash on auth config
        _initialized = False
        _init_error = str(exc)
        logger.warning("Firebase Admin initialization failed: %s", exc)
        return False


def verify_firebase_token(id_token: str) -> dict:
    """Verify a Firebase ID token and return its decoded claims."""
    if not init_firebase():
        raise FirebaseNotConfiguredError(_init_error or "Firebase is not configured.")
    return firebase_auth.verify_id_token(id_token, check_revoked=True)
