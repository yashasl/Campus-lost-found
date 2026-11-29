"""Administrator dashboard, user management and moderation endpoints."""
from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import joinedload

from ..constants import CATEGORY_VALUES
from ..database import utcnow
from ..dependencies import CurrentAdmin, DbSession
from ..models.claim import Claim
from ..models.enums import ClaimStatus, ItemStatus, Role
from ..models.found_item import FoundItem
from ..models.item_match import ItemMatch
from ..models.lost_item import LostItem
from ..models.user import User
from ..schemas.admin import (
    AdminDashboard,
    AdminDecision,
    AdminItemOut,
    AdminItemPage,
    AdminStats,
    CategoryBreakdown,
    DailyActivity,
    RecentActivity,
)
from ..schemas.claim import ClaimOut, ClaimPage
from ..schemas.user import AdminUserUpdate, UserOut, UserPage
from ..services.image import delete_item_image
from ..services.matching import delete_matches_for_item, refresh_matches_for_item
from ..services.notification import notify
from ..services.serializers import serialize_admin_item, serialize_claim

router = APIRouter(prefix="/admin", tags=["Admin"])

ItemType = Literal["lost", "found"]


def _claim_query():
    return select(Claim).options(
        joinedload(Claim.found_item),
        joinedload(Claim.claimant),
        joinedload(Claim.reviewer),
    )


def _get_item(db, item_type: str, item_id: int):
    if item_type not in ("lost", "found"):
        raise HTTPException(status_code=422, detail="Item type must be 'lost' or 'found'.")
    model = LostItem if item_type == "lost" else FoundItem
    item = db.scalar(
        select(model).options(joinedload(model.owner)).where(model.id == item_id)
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Item report not found.")
    return item


@router.get("/dashboard", response_model=AdminDashboard)
def dashboard(admin: CurrentAdmin, db: DbSession):
    total_users = db.scalar(select(func.count(User.id))) or 0
    active_users = db.scalar(select(func.count(User.id)).where(User.is_active.is_(True))) or 0
    total_lost = db.scalar(select(func.count(LostItem.id))) or 0
    total_found = db.scalar(select(func.count(FoundItem.id))) or 0
    pending_lost = db.scalar(
        select(func.count(LostItem.id)).where(LostItem.status == ItemStatus.pending)
    ) or 0
    pending_found = db.scalar(
        select(func.count(FoundItem.id)).where(FoundItem.status == ItemStatus.pending)
    ) or 0
    pending_claims = db.scalar(
        select(func.count(Claim.id)).where(Claim.status == ClaimStatus.pending)
    ) or 0
    approved_claims = db.scalar(
        select(func.count(Claim.id)).where(Claim.status == ClaimStatus.approved)
    ) or 0
    rejected_claims = db.scalar(
        select(func.count(Claim.id)).where(Claim.status == ClaimStatus.rejected)
    ) or 0
    total_claims = db.scalar(select(func.count(Claim.id))) or 0
    recovered = (
        db.scalar(select(func.count(LostItem.id)).where(LostItem.status == ItemStatus.recovered)) or 0
    ) + (
        db.scalar(select(func.count(FoundItem.id)).where(FoundItem.status == ItemStatus.recovered)) or 0
    )
    total_matches = db.scalar(select(func.count(ItemMatch.id))) or 0

    stats = AdminStats(
        total_users=total_users,
        active_users=active_users,
        total_lost_items=total_lost,
        total_found_items=total_found,
        pending_items=pending_lost + pending_found,
        pending_claims=pending_claims,
        approved_claims=approved_claims,
        rejected_claims=rejected_claims,
        total_claims=total_claims,
        recovered_items=recovered,
        total_matches=total_matches,
    )

    recent_lost = db.scalars(
        select(LostItem)
        .options(joinedload(LostItem.owner))
        .order_by(LostItem.created_at.desc())
        .limit(6)
    ).all()
    recent_found = db.scalars(
        select(FoundItem)
        .options(joinedload(FoundItem.owner))
        .order_by(FoundItem.created_at.desc())
        .limit(6)
    ).all()
    recent_claims = db.scalars(
        _claim_query().order_by(Claim.created_at.desc()).limit(6)
    ).all()
    recent_users = db.scalars(select(User).order_by(User.created_at.desc()).limit(6)).all()

    activity: list[RecentActivity] = []
    for item in recent_lost:
        activity.append(
            RecentActivity(
                id=f"lost-{item.id}",
                activity_type="lost_report",
                title=f"Lost report: {item.item_name}",
                description=f"{item.owner.full_name} · {item.category}",
                status=item.status.value,
                actor=item.owner.full_name,
                created_at=item.created_at,
            )
        )
    for item in recent_found:
        activity.append(
            RecentActivity(
                id=f"found-{item.id}",
                activity_type="found_report",
                title=f"Found report: {item.item_name}",
                description=f"{item.owner.full_name} · {item.category}",
                status=item.status.value,
                actor=item.owner.full_name,
                created_at=item.created_at,
            )
        )
    for claim in recent_claims:
        activity.append(
            RecentActivity(
                id=f"claim-{claim.id}",
                activity_type="claim",
                title=f"Claim for {claim.found_item.item_name}",
                description=f"{claim.claimant.full_name} submitted proof of ownership",
                status=claim.status.value,
                actor=claim.claimant.full_name,
                created_at=claim.created_at,
            )
        )
    for member in recent_users:
        activity.append(
            RecentActivity(
                id=f"user-{member.id}",
                activity_type="user",
                title="New member joined",
                description=f"{member.full_name} · {member.role.value.title()}",
                status="active" if member.is_active else "inactive",
                actor=member.full_name,
                created_at=member.created_at,
            )
        )
    activity.sort(key=lambda entry: entry.created_at, reverse=True)

    category_breakdown = []
    for category in CATEGORY_VALUES:
        category_breakdown.append(
            CategoryBreakdown(
                category=category,
                lost=db.scalar(
                    select(func.count(LostItem.id)).where(LostItem.category == category)
                ) or 0,
                found=db.scalar(
                    select(func.count(FoundItem.id)).where(FoundItem.category == category)
                ) or 0,
            )
        )

    start_day = date.today() - timedelta(days=6)
    start_dt = utcnow().replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=6)
    lost_rows = db.execute(
        select(func.date(LostItem.created_at), func.count(LostItem.id))
        .where(LostItem.created_at >= start_dt)
        .group_by(func.date(LostItem.created_at))
    ).all()
    found_rows = db.execute(
        select(func.date(FoundItem.created_at), func.count(FoundItem.id))
        .where(FoundItem.created_at >= start_dt)
        .group_by(func.date(FoundItem.created_at))
    ).all()
    claim_rows = db.execute(
        select(func.date(Claim.created_at), func.count(Claim.id))
        .where(Claim.created_at >= start_dt)
        .group_by(func.date(Claim.created_at))
    ).all()
    lost_map = {str(day): count for day, count in lost_rows}
    found_map = {str(day): count for day, count in found_rows}
    claim_map = {str(day): count for day, count in claim_rows}
    daily_activity = []
    for offset in range(7):
        day = start_day + timedelta(days=offset)
        key = day.isoformat()
        daily_activity.append(
            DailyActivity(
                date=day,
                lost=lost_map.get(key, 0),
                found=found_map.get(key, 0),
                claims=claim_map.get(key, 0),
            )
        )

    pending = db.scalars(
        _claim_query()
        .where(Claim.status == ClaimStatus.pending)
        .order_by(Claim.created_at.asc())
        .limit(5)
    ).all()

    return {
        "stats": stats,
        "recent_activity": activity[:12],
        "category_breakdown": category_breakdown,
        "daily_activity": daily_activity,
        "pending_claims": [serialize_claim(claim) for claim in pending],
    }


@router.get("/users", response_model=UserPage)
def list_users(
    admin: CurrentAdmin,
    db: DbSession,
    q: str | None = Query(None, max_length=120),
    role: Role | None = Query(None),
    is_active: bool | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
):
    conditions = []
    if q:
        needle = f"%{q.strip()}%"
        conditions.append(or_(User.full_name.ilike(needle), User.email.ilike(needle)))
    if role is not None:
        conditions.append(User.role == role)
    if is_active is not None:
        conditions.append(User.is_active == is_active)

    total = db.scalar(select(func.count(User.id)).where(*conditions)) or 0
    users = db.scalars(
        select(User)
        .where(*conditions)
        .order_by(User.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    pages = (total + page_size - 1) // page_size if total else 0
    return {
        "items": users,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": pages,
    }


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, payload: AdminUserUpdate, admin: CurrentAdmin, db: DbSession):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if target.id == admin.id:
        if payload.is_active is False:
            raise HTTPException(status_code=400, detail="You cannot deactivate your own account.")
        if payload.role is not None and payload.role != Role.admin:
            raise HTTPException(status_code=400, detail="You cannot remove your own admin role.")

    if payload.role is not None:
        target.role = payload.role
    if payload.is_active is not None:
        target.is_active = payload.is_active
        if not payload.is_active:
            notify(
                db,
                target.id,
                "Account deactivated",
                "Your Campus Lost & Found account was deactivated by an administrator.",
            )
        else:
            notify(
                db,
                target.id,
                "Account reactivated",
                "Your Campus Lost & Found account was reactivated. Welcome back.",
            )
    if payload.department is not None:
        target.department = " ".join(payload.department.split()) or None

    db.commit()
    db.refresh(target)
    return target


@router.get("/items", response_model=AdminItemPage)
def list_items(
    admin: CurrentAdmin,
    db: DbSession,
    item_type: Literal["lost", "found", "all"] = Query("all"),
    item_status: ItemStatus | None = Query(None, alias="status"),
    q: str | None = Query(None, max_length=120),
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
):
    combined: list[dict] = []

    if item_type in ("lost", "all"):
        conditions = []
        if item_status is not None:
            conditions.append(LostItem.status == item_status)
        if q:
            conditions.append(LostItem.item_name.ilike(f"%{q.strip()}%"))
        lost_items = db.scalars(
            select(LostItem)
            .options(joinedload(LostItem.owner))
            .where(*conditions)
            .order_by(LostItem.created_at.desc())
        ).all()
        combined.extend(serialize_admin_item(item, "lost") for item in lost_items)

    if item_type in ("found", "all"):
        conditions = []
        if item_status is not None:
            conditions.append(FoundItem.status == item_status)
        if q:
            conditions.append(FoundItem.item_name.ilike(f"%{q.strip()}%"))
        found_items = db.scalars(
            select(FoundItem)
            .options(joinedload(FoundItem.owner))
            .where(*conditions)
            .order_by(FoundItem.created_at.desc())
        ).all()
        combined.extend(serialize_admin_item(item, "found") for item in found_items)

    combined.sort(key=lambda entry: entry["created_at"], reverse=True)
    total = len(combined)
    start = (page - 1) * page_size
    page_items = combined[start : start + page_size]
    pages = (total + page_size - 1) // page_size if total else 0
    return {
        "items": page_items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": pages,
    }


@router.put("/items/{item_id}/approve", response_model=AdminItemOut)
def approve_item(
    item_id: int,
    admin: CurrentAdmin,
    db: DbSession,
    item_type: ItemType = Query(...),
    payload: AdminDecision | None = None,
):
    item = _get_item(db, item_type, item_id)
    if item.status in (ItemStatus.claimed, ItemStatus.recovered):
        raise HTTPException(status_code=409, detail="This item is part of a claim and cannot be re-approved.")
    item.status = ItemStatus.approved
    notify(
        db,
        item.user_id,
        "Report approved",
        f"Your {item_type} item report “{item.item_name}” was approved and is now published.",
    )
    db.commit()

    try:
        refresh_matches_for_item(db, item_type, item)
        db.commit()
    except Exception:
        db.rollback()

    db.refresh(item)
    return serialize_admin_item(item, item_type)


@router.put("/items/{item_id}/reject", response_model=AdminItemOut)
def reject_item(
    item_id: int,
    admin: CurrentAdmin,
    db: DbSession,
    item_type: ItemType = Query(...),
    payload: AdminDecision | None = None,
):
    item = _get_item(db, item_type, item_id)
    if item.status in (ItemStatus.claimed, ItemStatus.recovered):
        raise HTTPException(status_code=409, detail="This item is part of a claim and cannot be rejected.")
    item.status = ItemStatus.rejected
    delete_matches_for_item(db, item_type, item.id)
    remarks = (payload.remarks if payload and payload.remarks else "").strip()
    notify(
        db,
        item.user_id,
        "Report rejected",
        f"Your {item_type} item report “{item.item_name}” was rejected by an administrator."
        + (f" Remarks: {remarks}" if remarks else ""),
    )
    db.commit()
    db.refresh(item)
    return serialize_admin_item(item, item_type)


@router.put("/items/{item_id}/recover", response_model=AdminItemOut)
def mark_recovered(
    item_id: int,
    admin: CurrentAdmin,
    db: DbSession,
    item_type: ItemType = Query(...),
):
    item = _get_item(db, item_type, item_id)
    if item.status not in (ItemStatus.approved, ItemStatus.claimed):
        raise HTTPException(
            status_code=409,
            detail="Only approved or claimed items can be marked as recovered.",
        )
    item.status = ItemStatus.recovered
    notify(
        db,
        item.user_id,
        "Item marked as recovered",
        f"“{item.item_name}” has been marked as successfully returned. Thank you for helping the campus community.",
    )
    if item_type == "found":
        approved_claim = db.scalar(
            select(Claim).where(
                Claim.found_item_id == item.id, Claim.status == ClaimStatus.approved
            )
        )
        if approved_claim is not None:
            notify(
                db,
                approved_claim.claimant_id,
                "Item recovery confirmed",
                f"Your claim for “{item.item_name}” is complete. The item has been marked as recovered.",
            )
    db.commit()
    db.refresh(item)
    return serialize_admin_item(item, item_type)


@router.delete("/items/{item_type}/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(item_type: ItemType, item_id: int, admin: CurrentAdmin, db: DbSession):
    item = _get_item(db, item_type, item_id)
    image_path = item.image_path
    title = item.item_name
    owner_id = item.user_id
    db.delete(item)
    notify(
        db,
        owner_id,
        "Report removed",
        f"Your {item_type} item report “{title}” was removed by an administrator.",
    )
    db.commit()
    delete_item_image(image_path)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/claims", response_model=ClaimPage)
def list_claims(
    admin: CurrentAdmin,
    db: DbSession,
    claim_status: ClaimStatus | None = Query(None, alias="status"),
    q: str | None = Query(None, max_length=120),
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
):
    conditions = []
    if claim_status is not None:
        conditions.append(Claim.status == claim_status)
    if q:
        needle = f"%{q.strip()}%"
        conditions.append(
            or_(
                Claim.found_item.has(FoundItem.item_name.ilike(needle)),
                Claim.claimant.has(
                    or_(User.full_name.ilike(needle), User.email.ilike(needle))
                ),
            )
        )

    total = db.scalar(select(func.count(Claim.id)).where(*conditions)) or 0
    claims = db.scalars(
        _claim_query()
        .where(*conditions)
        .order_by(Claim.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    pages = (total + page_size - 1) // page_size if total else 0
    return {
        "items": [serialize_claim(claim) for claim in claims],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": pages,
    }
