"""In-app notification endpoints."""
from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select

from ..dependencies import CurrentUser, DbSession
from ..models.notification import Notification
from ..schemas.notification import NotificationList, NotificationOut, UnreadCount

router = APIRouter(prefix="/notifications", tags=["Notifications"])


def _unread_count(db, user_id: int) -> int:
    return db.scalar(
        select(func.count(Notification.id)).where(
            Notification.user_id == user_id, Notification.is_read.is_(False)
        )
    ) or 0


@router.get("", response_model=NotificationList)
def list_notifications(
    user: CurrentUser,
    db: DbSession,
    unread_only: bool = Query(False),
    limit: int = Query(50, ge=1, le=100),
):
    conditions = [Notification.user_id == user.id]
    if unread_only:
        conditions.append(Notification.is_read.is_(False))
    total = db.scalar(select(func.count(Notification.id)).where(*conditions)) or 0
    items = db.scalars(
        select(Notification)
        .where(*conditions)
        .order_by(Notification.created_at.desc())
        .limit(limit)
    ).all()
    return {
        "items": items,
        "unread_count": _unread_count(db, user.id),
        "total": total,
    }


@router.get("/unread-count", response_model=UnreadCount)
def unread_count(user: CurrentUser, db: DbSession):
    return {"unread_count": _unread_count(db, user.id)}


@router.put("/read-all", response_model=UnreadCount)
def mark_all_read(user: CurrentUser, db: DbSession):
    notifications = db.scalars(
        select(Notification).where(
            Notification.user_id == user.id, Notification.is_read.is_(False)
        )
    ).all()
    for notification in notifications:
        notification.is_read = True
    db.commit()
    return {"unread_count": 0}


@router.put("/{notification_id}/read", response_model=NotificationOut)
def mark_read(notification_id: int, user: CurrentUser, db: DbSession):
    notification = db.get(Notification, notification_id)
    if notification is None or notification.user_id != user.id:
        raise HTTPException(status_code=404, detail="Notification not found.")
    if not notification.is_read:
        notification.is_read = True
        db.commit()
        db.refresh(notification)
    return notification
