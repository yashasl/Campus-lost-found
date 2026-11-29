"""Lost item reporting, browsing, editing and matching endpoints."""
from datetime import date
from typing import Literal

from fastapi import APIRouter, File, Form, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import joinedload

from ..config import settings
from ..constants import CATEGORY_VALUES
from ..dependencies import CurrentUser, DbSession
from ..models.enums import ItemStatus, Role
from ..models.lost_item import LostItem
from ..schemas.item import ItemMatchList, LostItemOut, LostItemsPage
from ..services.image import delete_item_image, save_item_image
from ..services.item_utils import validate_item_fields
from ..services.matching import delete_matches_for_item, get_matches_for_item, refresh_matches_for_item
from ..services.notification import notify_admins
from ..services.serializers import serialize_lost, serialize_match

router = APIRouter(prefix="/lost-items", tags=["Lost Items"])

PUBLIC_STATUSES = (ItemStatus.approved, ItemStatus.claimed, ItemStatus.recovered)


def _get_item(db, item_id: int) -> LostItem:
    item = db.scalar(
        select(LostItem).options(joinedload(LostItem.owner)).where(LostItem.id == item_id)
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Lost item report not found.")
    return item


def _ensure_can_view(item: LostItem, user) -> None:
    if item.user_id == user.id or user.role == Role.admin:
        return
    if item.status not in PUBLIC_STATUSES:
        raise HTTPException(status_code=404, detail="Lost item report not found.")


@router.post("", response_model=LostItemOut, status_code=status.HTTP_201_CREATED)
def create_lost_item(
    user: CurrentUser,
    db: DbSession,
    item_name: str = Form(...),
    category: str = Form(...),
    description: str = Form(...),
    lost_location: str = Form(...),
    lost_date: date = Form(...),
    identifying_details: str | None = Form(None),
    image: UploadFile | None = File(None),
):
    cleaned = validate_item_fields(
        item_name=item_name,
        category=category,
        description=description,
        location=lost_location,
        item_date=lost_date,
        identifying_details=identifying_details,
    )

    image_path = save_item_image(image) if image is not None else None
    item = LostItem(
        user_id=user.id,
        item_name=cleaned["item_name"],
        category=cleaned["category"],
        description=cleaned["description"],
        identifying_details=cleaned["identifying_details"],
        image_path=image_path,
        lost_location=cleaned["location"],
        lost_date=cleaned["item_date"],
        status=ItemStatus.pending if settings.moderation_enabled else ItemStatus.approved,
    )
    try:
        db.add(item)
        db.flush()
        if item.status == ItemStatus.pending:
            notify_admins(
                db,
                "New lost item needs review",
                f"{user.full_name} reported a lost “{item.item_name}”. Review it in the admin panel.",
            )
        db.commit()
        db.refresh(item)
    except Exception:
        db.rollback()
        delete_item_image(image_path)
        raise

    if item.status == ItemStatus.approved:
        try:
            refresh_matches_for_item(db, "lost", item)
            db.commit()
        except Exception:  # matching must never block a report
            db.rollback()

    return serialize_lost(item, user, include_private=True)


@router.get("", response_model=LostItemsPage)
def list_lost_items(
    user: CurrentUser,
    db: DbSession,
    q: str | None = Query(None, max_length=120),
    category: str | None = Query(None),
    location: str | None = Query(None, max_length=200),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    item_status: ItemStatus | None = Query(None, alias="status"),
    mine: bool = Query(False),
    sort: Literal["newest", "oldest", "name"] = Query("newest"),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=50),
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status_code=422, detail="The start date must be before the end date.")

    conditions = []
    if mine:
        conditions.append(LostItem.user_id == user.id)
        if item_status is not None:
            conditions.append(LostItem.status == item_status)
    else:
        if item_status is not None:
            if item_status not in PUBLIC_STATUSES:
                return {"items": [], "total": 0, "page": page, "page_size": page_size, "pages": 0}
            conditions.append(LostItem.status == item_status)
        else:
            conditions.append(LostItem.status.in_(PUBLIC_STATUSES))

    if q:
        needle = f"%{q.strip()}%"
        conditions.append(or_(LostItem.item_name.ilike(needle), LostItem.description.ilike(needle)))
    if category:
        if category not in CATEGORY_VALUES:
            raise HTTPException(status_code=422, detail="Unknown item category.")
        conditions.append(LostItem.category == category)
    if location:
        conditions.append(LostItem.lost_location.ilike(f"%{location.strip()}%"))
    if date_from:
        conditions.append(LostItem.lost_date >= date_from)
    if date_to:
        conditions.append(LostItem.lost_date <= date_to)

    total = db.scalar(select(func.count(LostItem.id)).where(*conditions)) or 0
    order = {
        "newest": LostItem.created_at.desc(),
        "oldest": LostItem.created_at.asc(),
        "name": LostItem.item_name.asc(),
    }[sort]
    items = db.scalars(
        select(LostItem)
        .options(joinedload(LostItem.owner))
        .where(*conditions)
        .order_by(order, LostItem.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    pages = (total + page_size - 1) // page_size if total else 0
    return {
        "items": [serialize_lost(item, user) for item in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": pages,
    }


@router.get("/{item_id}", response_model=LostItemOut)
def get_lost_item(item_id: int, user: CurrentUser, db: DbSession):
    item = _get_item(db, item_id)
    _ensure_can_view(item, user)
    include_private = item.user_id == user.id or user.role == Role.admin
    return serialize_lost(item, user, include_private=include_private)


@router.put("/{item_id}", response_model=LostItemOut)
def update_lost_item(
    item_id: int,
    user: CurrentUser,
    db: DbSession,
    item_name: str | None = Form(None),
    category: str | None = Form(None),
    description: str | None = Form(None),
    lost_location: str | None = Form(None),
    lost_date: date | None = Form(None),
    identifying_details: str | None = Form(None),
    image: UploadFile | None = File(None),
    remove_image: bool = Form(False),
):
    item = _get_item(db, item_id)
    if item.user_id != user.id and user.role != Role.admin:
        raise HTTPException(status_code=403, detail="You can only edit your own reports.")
    if item.status in (ItemStatus.claimed, ItemStatus.recovered):
        raise HTTPException(
            status_code=409,
            detail="This report can no longer be edited because the item is part of an active or completed claim.",
        )

    cleaned = validate_item_fields(
        item_name=item_name if item_name is not None else item.item_name,
        category=category if category is not None else item.category,
        description=description if description is not None else item.description,
        location=lost_location if lost_location is not None else item.lost_location,
        item_date=lost_date if lost_date is not None else item.lost_date,
        identifying_details=(
            identifying_details if identifying_details is not None else item.identifying_details
        ),
    )

    old_image = item.image_path
    new_image: str | None = None
    if image is not None:
        new_image = save_item_image(image)

    item.item_name = cleaned["item_name"]
    item.category = cleaned["category"]
    item.description = cleaned["description"]
    item.identifying_details = cleaned["identifying_details"]
    item.lost_location = cleaned["location"]
    item.lost_date = cleaned["item_date"]
    if new_image:
        item.image_path = new_image
    elif remove_image:
        item.image_path = None

    if settings.moderation_enabled and item.status in (ItemStatus.approved, ItemStatus.rejected):
        item.status = ItemStatus.pending
    elif not settings.moderation_enabled and item.status == ItemStatus.rejected:
        item.status = ItemStatus.pending

    if item.status == ItemStatus.pending:
        delete_matches_for_item(db, "lost", item.id)
        notify_admins(
            db,
            "Lost item updated and needs review",
            f"“{item.item_name}” was edited by {user.full_name} and needs moderation.",
        )

    try:
        db.commit()
        db.refresh(item)
    except Exception:
        db.rollback()
        if new_image:
            delete_item_image(new_image)
        raise

    if new_image and old_image:
        delete_item_image(old_image)
    elif remove_image and old_image:
        delete_item_image(old_image)

    if item.status == ItemStatus.approved:
        try:
            refresh_matches_for_item(db, "lost", item)
            db.commit()
        except Exception:
            db.rollback()

    return serialize_lost(item, user, include_private=True)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_lost_item(item_id: int, user: CurrentUser, db: DbSession):
    item = _get_item(db, item_id)
    if item.user_id != user.id and user.role != Role.admin:
        raise HTTPException(status_code=403, detail="You can only delete your own reports.")
    if item.status in (ItemStatus.claimed, ItemStatus.recovered):
        raise HTTPException(
            status_code=409,
            detail="This report cannot be deleted while it is linked to an active or completed claim.",
        )
    image_path = item.image_path
    db.delete(item)
    db.commit()
    delete_item_image(image_path)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{item_id}/matches", response_model=ItemMatchList)
def lost_item_matches(item_id: int, user: CurrentUser, db: DbSession):
    item = _get_item(db, item_id)
    if item.user_id != user.id and user.role != Role.admin:
        raise HTTPException(status_code=403, detail="Potential matches are visible to the report owner.")
    matches = get_matches_for_item(db, "lost", item.id)
    return {
        "matches": [serialize_match(match, "lost") for match in matches],
        "total": len(matches),
    }
