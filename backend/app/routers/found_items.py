"""Found item reporting, browsing, editing and matching endpoints."""
from datetime import date
from typing import Literal

from fastapi import APIRouter, File, Form, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import joinedload

from ..config import settings
from ..constants import CATEGORY_VALUES
from ..dependencies import CurrentUser, DbSession
from ..models.claim import Claim
from ..models.enums import ClaimStatus, ItemStatus, Role
from ..models.found_item import FoundItem
from ..schemas.item import FoundItemOut, FoundItemsPage, ItemMatchList
from ..services.image import delete_item_image, save_item_image
from ..services.item_utils import validate_item_fields
from ..services.matching import delete_matches_for_item, get_matches_for_item, refresh_matches_for_item
from ..services.notification import notify, notify_admins
from ..services.serializers import serialize_found, serialize_match

router = APIRouter(prefix="/found-items", tags=["Found Items"])

PUBLIC_STATUSES = (ItemStatus.approved, ItemStatus.claimed, ItemStatus.recovered)


def _get_item(db, item_id: int) -> FoundItem:
    item = db.scalar(
        select(FoundItem).options(joinedload(FoundItem.owner)).where(FoundItem.id == item_id)
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Found item report not found.")
    return item


def _ensure_can_view(item: FoundItem, user) -> None:
    if item.user_id == user.id or user.role == Role.admin:
        return
    if item.status not in PUBLIC_STATUSES:
        raise HTTPException(status_code=404, detail="Found item report not found.")


@router.post("", response_model=FoundItemOut, status_code=status.HTTP_201_CREATED)
def create_found_item(
    user: CurrentUser,
    db: DbSession,
    item_name: str = Form(...),
    category: str = Form(...),
    description: str = Form(...),
    found_location: str = Form(...),
    found_date: date = Form(...),
    identifying_details: str | None = Form(None),
    image: UploadFile | None = File(None),
):
    cleaned = validate_item_fields(
        item_name=item_name,
        category=category,
        description=description,
        location=found_location,
        item_date=found_date,
        identifying_details=identifying_details,
    )

    image_path = save_item_image(image) if image is not None else None
    item = FoundItem(
        user_id=user.id,
        item_name=cleaned["item_name"],
        category=cleaned["category"],
        description=cleaned["description"],
        identifying_details=cleaned["identifying_details"],
        image_path=image_path,
        found_location=cleaned["location"],
        found_date=cleaned["item_date"],
        status=ItemStatus.pending if settings.moderation_enabled else ItemStatus.approved,
    )
    try:
        db.add(item)
        db.flush()
        if item.status == ItemStatus.pending:
            notify_admins(
                db,
                "New found item needs review",
                f"{user.full_name} reported a found “{item.item_name}”. Review it in the admin panel.",
            )
        db.commit()
        db.refresh(item)
    except Exception:
        db.rollback()
        delete_item_image(image_path)
        raise

    if item.status == ItemStatus.approved:
        try:
            refresh_matches_for_item(db, "found", item)
            db.commit()
        except Exception:
            db.rollback()

    return serialize_found(item, user, include_private=True)


@router.get("", response_model=FoundItemsPage)
def list_found_items(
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
        conditions.append(FoundItem.user_id == user.id)
        if item_status is not None:
            conditions.append(FoundItem.status == item_status)
    else:
        if item_status is not None:
            if item_status not in PUBLIC_STATUSES:
                return {"items": [], "total": 0, "page": page, "page_size": page_size, "pages": 0}
            conditions.append(FoundItem.status == item_status)
        else:
            conditions.append(FoundItem.status.in_(PUBLIC_STATUSES))

    if q:
        needle = f"%{q.strip()}%"
        conditions.append(or_(FoundItem.item_name.ilike(needle), FoundItem.description.ilike(needle)))
    if category:
        if category not in CATEGORY_VALUES:
            raise HTTPException(status_code=422, detail="Unknown item category.")
        conditions.append(FoundItem.category == category)
    if location:
        conditions.append(FoundItem.found_location.ilike(f"%{location.strip()}%"))
    if date_from:
        conditions.append(FoundItem.found_date >= date_from)
    if date_to:
        conditions.append(FoundItem.found_date <= date_to)

    total = db.scalar(select(func.count(FoundItem.id)).where(*conditions)) or 0
    order = {
        "newest": FoundItem.created_at.desc(),
        "oldest": FoundItem.created_at.asc(),
        "name": FoundItem.item_name.asc(),
    }[sort]
    items = db.scalars(
        select(FoundItem)
        .options(joinedload(FoundItem.owner))
        .where(*conditions)
        .order_by(order, FoundItem.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    claim_counts: dict[int, int] = {}
    if items:
        rows = db.execute(
            select(Claim.found_item_id, func.count(Claim.id))
            .where(Claim.found_item_id.in_([item.id for item in items]))
            .group_by(Claim.found_item_id)
        ).all()
        claim_counts = {found_item_id: count for found_item_id, count in rows}

    pages = (total + page_size - 1) // page_size if total else 0
    return {
        "items": [
            serialize_found(item, user, claim_count=claim_counts.get(item.id, 0))
            for item in items
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": pages,
    }


@router.get("/{item_id}", response_model=FoundItemOut)
def get_found_item(item_id: int, user: CurrentUser, db: DbSession):
    item = _get_item(db, item_id)
    _ensure_can_view(item, user)

    claim_count = db.scalar(
        select(func.count(Claim.id)).where(Claim.found_item_id == item.id)
    ) or 0
    my_claim = db.scalar(
        select(Claim)
        .where(Claim.found_item_id == item.id, Claim.claimant_id == user.id)
        .order_by(Claim.created_at.desc())
    )
    claimable = (
        item.status == ItemStatus.approved
        and item.user_id != user.id
        and user.role != Role.admin
        and my_claim is None
    )
    include_private = item.user_id == user.id or user.role == Role.admin
    return serialize_found(
        item,
        user,
        include_private=include_private,
        claim_count=claim_count,
        my_claim_status=my_claim.status if my_claim else None,
        claimable=claimable,
    )


@router.put("/{item_id}", response_model=FoundItemOut)
def update_found_item(
    item_id: int,
    user: CurrentUser,
    db: DbSession,
    item_name: str | None = Form(None),
    category: str | None = Form(None),
    description: str | None = Form(None),
    found_location: str | None = Form(None),
    found_date: date | None = Form(None),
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
    claim_count = db.scalar(
        select(func.count(Claim.id)).where(Claim.found_item_id == item.id)
    ) or 0
    if claim_count:
        raise HTTPException(
            status_code=409,
            detail="This found report has ownership claims and can no longer be edited.",
        )

    cleaned = validate_item_fields(
        item_name=item_name if item_name is not None else item.item_name,
        category=category if category is not None else item.category,
        description=description if description is not None else item.description,
        location=found_location if found_location is not None else item.found_location,
        item_date=found_date if found_date is not None else item.found_date,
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
    item.found_location = cleaned["location"]
    item.found_date = cleaned["item_date"]
    if new_image:
        item.image_path = new_image
    elif remove_image:
        item.image_path = None

    if settings.moderation_enabled and item.status in (ItemStatus.approved, ItemStatus.rejected):
        item.status = ItemStatus.pending
    elif not settings.moderation_enabled and item.status == ItemStatus.rejected:
        item.status = ItemStatus.pending

    if item.status == ItemStatus.pending:
        delete_matches_for_item(db, "found", item.id)
        notify_admins(
            db,
            "Found item updated and needs review",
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
            refresh_matches_for_item(db, "found", item)
            db.commit()
        except Exception:
            db.rollback()

    return serialize_found(item, user, include_private=True, claim_count=claim_count)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_found_item(item_id: int, user: CurrentUser, db: DbSession):
    item = _get_item(db, item_id)
    if item.user_id != user.id and user.role != Role.admin:
        raise HTTPException(status_code=403, detail="You can only delete your own reports.")
    if item.status in (ItemStatus.claimed, ItemStatus.recovered):
        raise HTTPException(
            status_code=409,
            detail="This report cannot be deleted while it is linked to an active or completed claim.",
        )
    claim_count = db.scalar(
        select(func.count(Claim.id)).where(Claim.found_item_id == item.id)
    ) or 0
    if claim_count:
        raise HTTPException(
            status_code=409,
            detail="This found report has ownership claims and cannot be deleted. Ask an administrator for help.",
        )
    image_path = item.image_path
    db.delete(item)
    db.commit()
    delete_item_image(image_path)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{item_id}/matches", response_model=ItemMatchList)
def found_item_matches(item_id: int, user: CurrentUser, db: DbSession):
    item = _get_item(db, item_id)
    if item.user_id != user.id and user.role != Role.admin:
        raise HTTPException(status_code=403, detail="Potential matches are visible to the report owner.")
    matches = get_matches_for_item(db, "found", item.id)
    return {
        "matches": [serialize_match(match, "found") for match in matches],
        "total": len(matches),
    }
