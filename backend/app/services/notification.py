"""Helpers for creating in-app notifications."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models.enums import Role
from ..models.notification import Notification
from ..models.user import User


def notify(db: Session, user_id: int, title: str, message: str) -> Notification:
    notification = Notification(user_id=user_id, title=title, message=message)
    db.add(notification)
    return notification


def notify_admins(db: Session, title: str, message: str, exclude_user_id: int | None = None) -> None:
    admin_ids = db.scalars(
        select(User.id).where(User.role == Role.admin, User.is_active.is_(True))
    ).all()
    for admin_id in admin_ids:
        if exclude_user_id is not None and admin_id == exclude_user_id:
            continue
        notify(db, admin_id, title, message)
