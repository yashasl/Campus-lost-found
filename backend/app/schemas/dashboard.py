"""Student/faculty dashboard schemas."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from ..models.enums import ItemStatus
from .claim import ClaimOut
from .notification import NotificationOut


class MyStats(BaseModel):
    lost_reports: int
    found_reports: int
    total_claims: int
    pending_claims: int
    approved_claims: int
    recovered_items: int
    unread_notifications: int
    potential_matches: int


class RecentItem(BaseModel):
    id: int
    item_type: Literal["lost", "found"]
    item_name: str
    status: ItemStatus
    image_url: str | None = None
    created_at: datetime


class UserDashboard(BaseModel):
    stats: MyStats
    recent_items: list[RecentItem]
    recent_claims: list[ClaimOut]
    recent_notifications: list[NotificationOut]
