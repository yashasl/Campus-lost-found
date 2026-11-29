"""Admin dashboard and management schemas."""
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel

from ..models.enums import ItemStatus
from .claim import ClaimOut
from .user import UserBrief


class AdminStats(BaseModel):
    total_users: int
    active_users: int
    total_lost_items: int
    total_found_items: int
    pending_items: int
    pending_claims: int
    approved_claims: int
    rejected_claims: int
    total_claims: int
    recovered_items: int
    total_matches: int


class RecentActivity(BaseModel):
    id: str
    activity_type: Literal["lost_report", "found_report", "claim", "user"]
    title: str
    description: str
    status: str | None = None
    actor: str | None = None
    created_at: datetime


class CategoryBreakdown(BaseModel):
    category: str
    lost: int
    found: int


class DailyActivity(BaseModel):
    date: date
    lost: int
    found: int
    claims: int


class AdminDashboard(BaseModel):
    stats: AdminStats
    recent_activity: list[RecentActivity]
    category_breakdown: list[CategoryBreakdown]
    daily_activity: list[DailyActivity]
    pending_claims: list[ClaimOut]


class PublicFoundItem(BaseModel):
    id: int
    item_name: str
    category: str
    found_location: str
    found_date: date
    image_url: str | None = None


class PublicStats(BaseModel):
    total_lost_items: int
    total_found_items: int
    recovered_items: int
    active_members: int
    successful_claims: int
    recent_found: list[PublicFoundItem]


class AdminItemOut(BaseModel):
    id: int
    item_type: Literal["lost", "found"]
    item_name: str
    category: str
    description: str
    identifying_details: str | None = None
    image_url: str | None = None
    location: str
    item_date: date
    status: ItemStatus
    owner: UserBrief
    created_at: datetime


class AdminItemPage(BaseModel):
    items: list[AdminItemOut]
    total: int
    page: int
    page_size: int
    pages: int


class AdminDecision(BaseModel):
    remarks: str | None = None
