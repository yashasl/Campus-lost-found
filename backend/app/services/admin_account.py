"""Ensure the configured administrator account exists with the configured password."""
import logging

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..models.enums import Role
from ..models.user import User
from ..security import hash_password, verify_password
from .item_utils import normalize_email

logger = logging.getLogger("campus_lost_found.admin")


def ensure_admin_account(db: Session) -> User | None:
    """Create or update the admin account from ADMIN_EMAIL / ADMIN_PASSWORD.

    ADMIN_PASSWORD is the source of truth: if it changes, the stored hash is updated
    on the next startup.
    """
    email = normalize_email(settings.admin_email or "")
    password = settings.admin_password or ""
    if not email or not password:
        logger.warning("ADMIN_EMAIL or ADMIN_PASSWORD is empty; no administrator account created.")
        return None

    user = db.scalar(select(User).where(func.lower(User.email) == email))
    if user is None:
        user = User(
            full_name=settings.admin_name or "Campus Administrator",
            email=email,
            hashed_password=hash_password(password),
            department="Administration",
            role=Role.admin,
            is_active=True,
        )
        db.add(user)
        logger.info("Created administrator account %s", email)
    else:
        if user.role != Role.admin:
            user.role = Role.admin
        if not user.is_active:
            user.is_active = True
        if not verify_password(password, user.hashed_password):
            user.hashed_password = hash_password(password)
    db.commit()
    db.refresh(user)
    return user
