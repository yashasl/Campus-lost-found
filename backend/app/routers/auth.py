"""Email + password authentication that issues JWT access tokens."""
from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, select

from ..config import settings
from ..dependencies import CurrentUser, DbSession
from ..models.enums import Role
from ..models.user import User
from ..schemas.user import LoginRequest, RegisterRequest, Token, UserOut
from ..security import create_access_token, hash_password, verify_password
from ..services.item_utils import is_valid_college_email, normalize_email
from ..services.notification import notify

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _token_response(user: User) -> dict:
    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": user,
    }


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: DbSession):
    """Create a regular user account. Administrator accounts cannot be created here."""
    email = normalize_email(str(payload.email))

    if settings.require_college_email and not is_valid_college_email(
        email, settings.college_email_domain
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Please use a college email ending in @{settings.college_email_domain}.",
        )

    if db.scalar(select(User).where(func.lower(User.email) == email)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Please sign in instead.",
        )

    user = User(
        full_name=" ".join(payload.full_name.split()),
        email=email,
        hashed_password=hash_password(payload.password),
        department=(payload.department or "").strip() or None,
        role=payload.role,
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


@router.post("/login", response_model=Token)
def login(payload: LoginRequest, db: DbSession):
    """Sign in with email and password (users and administrators)."""
    email = normalize_email(str(payload.email))
    user = db.scalar(select(User).where(func.lower(User.email) == email))

    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated. Contact an administrator.",
        )
    return _token_response(user)


@router.get("/me", response_model=UserOut)
def read_current_user(user: CurrentUser):
    return user
