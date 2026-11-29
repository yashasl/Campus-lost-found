"""Google-only authentication via Firebase ID tokens."""
import logging

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, select

from ..config import settings
from ..constants import UNUSABLE_PASSWORD
from ..dependencies import CurrentUser, DbSession
from ..models.enums import Role
from ..models.user import User
from ..schemas.user import FirebaseLogin, Token, UserOut
from ..security import create_access_token
from ..services.firebase import FirebaseNotConfiguredError, verify_firebase_token
from ..services.item_utils import is_valid_college_email, normalize_email
from ..services.notification import notify

logger = logging.getLogger("campus_lost_found.auth")

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _token_response(user: User) -> dict:
    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": user,
    }


def _verified_claims(id_token: str) -> dict:
    try:
        claims = verify_firebase_token(id_token)
    except FirebaseNotConfiguredError as exc:
        logger.error("Firebase is not configured: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Google sign-in is not configured: {exc}",
        )
    except Exception as exc:
        logger.warning("Firebase ID token verification failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="We could not verify your Google sign-in. Please try again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not claims.get("email"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your Google account did not provide an email address.",
        )
    if not claims.get("email_verified"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your Google account email is not verified.",
        )
    if not (claims.get("uid") or claims.get("sub")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="We could not verify your Google sign-in. Please try again.",
        )
    return claims


@router.post("/firebase", response_model=Token)
def firebase_login(payload: FirebaseLogin, db: DbSession):
    claims = _verified_claims(payload.id_token)
    email = normalize_email(str(claims["email"]))
    firebase_uid = str(claims.get("uid") or claims.get("sub"))

    if settings.require_college_email and not is_valid_college_email(
        email, settings.college_email_domain
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Please sign in with a college email ending in @{settings.college_email_domain}.",
        )

    display_name = " ".join(str(claims.get("name") or email.split("@")[0]).split())[:120]
    is_admin_email = email in set(settings.admin_email_list)

    user = db.scalar(select(User).where(User.firebase_uid == firebase_uid))
    if user is None:
        user = db.scalar(select(User).where(func.lower(User.email) == email))

    if user is not None:
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been deactivated. Contact an administrator.",
            )
        if user.firebase_uid != firebase_uid:
            user.firebase_uid = firebase_uid
        if is_admin_email and user.role != Role.admin:
            user.role = Role.admin
        if not user.full_name and display_name:
            user.full_name = display_name
        if user.hashed_password != UNUSABLE_PASSWORD:
            user.hashed_password = UNUSABLE_PASSWORD
        db.commit()
        db.refresh(user)
        return _token_response(user)

    user = User(
        full_name=display_name or "Campus Member",
        email=email,
        hashed_password=UNUSABLE_PASSWORD,
        firebase_uid=firebase_uid,
        department=None,
        role=Role.admin if is_admin_email else Role.student,
        is_active=True,
    )
    db.add(user)
    db.flush()
    notify(
        db,
        user.id,
        "Welcome to Campus Lost & Found",
        "Your account is ready. Report a lost item or browse found items to get started.",
    )
    db.commit()
    db.refresh(user)
    return _token_response(user)


@router.get("/me", response_model=UserOut)
def read_current_user(user: CurrentUser):
    return user
