"""Current-user dashboard and public platform stats."""
from datetime import datetime, timedelta

from fastapi import APIRouter
from sqlalchemy import func, or_, select
from sqlalchemy.orm import joinedload

from ..database import utcnow
from ..dependencies import CurrentUser, DbSession
from ..models.claim import Claim
from ..models.enums import ClaimStatus, ItemStatus, MatchStatus
from ..models.found_item import FoundItem
from ..models.item_match import ItemMatch
from ..models.lost_item import LostItem
from ..models.notification import Notification
from ..models.user import User
from ..schemas.admin import PublicFoundItem, PublicStats
from ..schemas.dashboard import MyStats, RecentItem, UserDashboard
from ..services.serializers import serialize_claim

router = APIRouter(tags=["Users"])


@router.get("/users/dashboard", response_model=UserDashboard)
def my_dashboard(user: CurrentUser, db: DbSession):
    lost_reports = db.scalar(
        select(func.count(LostItem.id)).where(LostItem.user_id == user.id)
    ) or 0
    found_reports = db.scalar(
        select(func.count(FoundItem.id)).where(FoundItem.user_id == user.id)
    ) or 0
    total_claims = db.scalar(
        select(func.count(Claim.id)).where(Claim.claimant_id == user.id)
    ) or 0
    pending_claims = db.scalar(
        select(func.count(Claim.id)).where(
            Claim.claimant_id == user.id, Claim.status == ClaimStatus.pending
        )
    ) or 0
    approved_claims = db.scalar(
        select(func.count(Claim.id)).where(
            Claim.claimant_id == user.id, Claim.status == ClaimStatus.approved
        )
    ) or 0
    recovered_items = (
        db.scalar(
            select(func.count(LostItem.id)).where(
                LostItem.user_id == user.id, LostItem.status == ItemStatus.recovered
            )
        )
        or 0
    ) + (
        db.scalar(
            select(func.count(FoundItem.id)).where(
                FoundItem.user_id == user.id, FoundItem.status == ItemStatus.recovered
            )
        )
        or 0
    )
    unread_notifications = db.scalar(
        select(func.count(Notification.id)).where(
            Notification.user_id == user.id, Notification.is_read.is_(False)
        )
    ) or 0
    potential_matches = db.scalar(
        select(func.count(ItemMatch.id))
        .join(LostItem, ItemMatch.lost_item_id == LostItem.id)
        .join(FoundItem, ItemMatch.found_item_id == FoundItem.id)
        .where(
            ItemMatch.status == MatchStatus.suggested,
            or_(LostItem.user_id == user.id, FoundItem.user_id == user.id),
        )
    ) or 0

    lost_recent = db.scalars(
        select(LostItem).where(LostItem.user_id == user.id).order_by(LostItem.created_at.desc()).limit(5)
    ).all()
    found_recent = db.scalars(
        select(FoundItem).where(FoundItem.user_id == user.id).order_by(FoundItem.created_at.desc()).limit(5)
    ).all()
    recent_items = [
        RecentItem(
            id=item.id,
            item_type="lost",
            item_name=item.item_name,
            status=item.status,
            image_url=item.image_path,
            created_at=item.created_at,
        )
        for item in lost_recent
    ] + [
        RecentItem(
            id=item.id,
            item_type="found",
            item_name=item.item_name,
            status=item.status,
            image_url=item.image_path,
            created_at=item.created_at,
        )
        for item in found_recent
    ]
    recent_items.sort(key=lambda entry: entry.created_at, reverse=True)

    claims = db.scalars(
        select(Claim)
        .options(
            joinedload(Claim.found_item),
            joinedload(Claim.claimant),
            joinedload(Claim.reviewer),
        )
        .where(Claim.claimant_id == user.id)
        .order_by(Claim.created_at.desc())
        .limit(5)
    ).all()

    notifications = db.scalars(
        select(Notification)
        .where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(5)
    ).all()

    return {
        "stats": MyStats(
            lost_reports=lost_reports,
            found_reports=found_reports,
            total_claims=total_claims,
            pending_claims=pending_claims,
            approved_claims=approved_claims,
            recovered_items=recovered_items,
            unread_notifications=unread_notifications,
            potential_matches=potential_matches,
        ),
        "recent_items": recent_items[:5],
        "recent_claims": [serialize_claim(claim) for claim in claims],
        "recent_notifications": notifications,
    }


@router.get("/stats/public", response_model=PublicStats)
def public_stats(db: DbSession):
    published = (ItemStatus.approved, ItemStatus.claimed, ItemStatus.recovered)
    total_lost = db.scalar(
        select(func.count(LostItem.id)).where(LostItem.status.in_(published))
    ) or 0
    total_found = db.scalar(
        select(func.count(FoundItem.id)).where(FoundItem.status.in_(published))
    ) or 0
    recovered = (
        db.scalar(
            select(func.count(LostItem.id)).where(LostItem.status == ItemStatus.recovered)
        )
        or 0
    ) + (
        db.scalar(
            select(func.count(FoundItem.id)).where(FoundItem.status == ItemStatus.recovered)
        )
        or 0
    )
    active_members = db.scalar(
        select(func.count(User.id)).where(User.is_active.is_(True))
    ) or 0
    successful_claims = db.scalar(
        select(func.count(Claim.id)).where(Claim.status == ClaimStatus.approved)
    ) or 0
    recent_found = db.scalars(
        select(FoundItem)
        .where(FoundItem.status == ItemStatus.approved)
        .order_by(FoundItem.created_at.desc())
        .limit(3)
    ).all()
    return PublicStats(
        total_lost_items=total_lost,
        total_found_items=total_found,
        recovered_items=recovered,
        active_members=active_members,
        successful_claims=successful_claims,
        recent_found=[
            PublicFoundItem(
                id=item.id,
                item_name=item.item_name,
                category=item.category,
                found_location=item.found_location,
                found_date=item.found_date,
                image_url=item.image_path,
            )
            for item in recent_found
        ],
    )
