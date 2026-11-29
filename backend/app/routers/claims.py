"""Ownership claim submission, tracking and admin review."""
from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload

from ..dependencies import CurrentAdmin, CurrentUser, DbSession
from ..models.claim import Claim
from ..models.enums import ClaimStatus, ItemStatus, Role
from ..models.found_item import FoundItem
from ..schemas.claim import ClaimCreate, ClaimOut, ClaimPage, ClaimReview
from ..services.notification import notify, notify_admins
from ..services.serializers import serialize_claim

router = APIRouter(prefix="/claims", tags=["Claims"])


def _claim_query():
    return select(Claim).options(
        joinedload(Claim.found_item),
        joinedload(Claim.claimant),
        joinedload(Claim.reviewer),
    )


def _get_claim(db, claim_id: int) -> Claim:
    claim = db.scalar(_claim_query().where(Claim.id == claim_id))
    if claim is None:
        raise HTTPException(status_code=404, detail="Claim not found.")
    return claim


@router.post("", response_model=ClaimOut, status_code=status.HTTP_201_CREATED)
def submit_claim(payload: ClaimCreate, user: CurrentUser, db: DbSession):
    item = db.get(FoundItem, payload.found_item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Found item report not found.")
    if user.role == Role.admin:
        raise HTTPException(status_code=403, detail="Administrators cannot submit ownership claims.")
    if item.user_id == user.id:
        raise HTTPException(status_code=400, detail="You cannot claim an item you reported as found.")
    if item.status != ItemStatus.approved:
        raise HTTPException(
            status_code=409,
            detail="This item is no longer open for ownership claims.",
        )

    existing = db.scalar(
        select(Claim).where(Claim.found_item_id == item.id, Claim.claimant_id == user.id)
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="You have already submitted a claim for this item.")

    claim = Claim(
        found_item_id=item.id,
        claimant_id=user.id,
        proof_description=payload.proof_description,
        status=ClaimStatus.pending,
    )
    db.add(claim)
    db.flush()
    notify_admins(
        db,
        "New ownership claim",
        f"{user.full_name} submitted an ownership claim for “{item.item_name}”. Review the proof in the admin panel.",
    )
    notify(
        db,
        item.user_id,
        "Ownership claim submitted",
        f"Someone submitted an ownership claim for the “{item.item_name}” you found. "
        "An administrator will review it.",
    )
    db.commit()

    claim = _get_claim(db, claim.id)
    return serialize_claim(claim)


@router.get("/my-claims", response_model=ClaimPage)
def my_claims(
    user: CurrentUser,
    db: DbSession,
    claim_status: ClaimStatus | None = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
):
    conditions = [Claim.claimant_id == user.id]
    if claim_status is not None:
        conditions.append(Claim.status == claim_status)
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


@router.get("/{claim_id}", response_model=ClaimOut)
def get_claim(claim_id: int, user: CurrentUser, db: DbSession):
    claim = _get_claim(db, claim_id)
    if claim.claimant_id != user.id and user.role != Role.admin:
        raise HTTPException(status_code=403, detail="You do not have access to this claim.")
    return serialize_claim(claim)


@router.put("/{claim_id}/review", response_model=ClaimOut)
def review_claim(claim_id: int, payload: ClaimReview, admin: CurrentAdmin, db: DbSession):
    claim = _get_claim(db, claim_id)
    if claim.claimant_id == admin.id:
        raise HTTPException(status_code=403, detail="You cannot review your own claim.")
    if claim.status != ClaimStatus.pending:
        raise HTTPException(status_code=409, detail="This claim has already been reviewed.")

    item = claim.found_item
    new_status = ClaimStatus(payload.status)

    if new_status == ClaimStatus.approved:
        if item.status != ItemStatus.approved:
            raise HTTPException(
                status_code=409,
                detail="This item is no longer available for claim approval.",
            )
        item.status = ItemStatus.claimed
        claim.status = ClaimStatus.approved
        claim.reviewed_by = admin.id
        claim.admin_remarks = payload.admin_remarks

        other_claims = db.scalars(
            select(Claim).where(
                Claim.found_item_id == item.id,
                Claim.id != claim.id,
                Claim.status == ClaimStatus.pending,
            )
        ).all()
        for other in other_claims:
            other.status = ClaimStatus.rejected
            other.reviewed_by = admin.id
            other.admin_remarks = "Another ownership claim was approved for this item."
            notify(
                db,
                other.claimant_id,
                "Ownership claim not approved",
                f"Your claim for “{item.item_name}” was not approved because another claim was verified.",
            )

        notify(
            db,
            claim.claimant_id,
            "Ownership claim approved",
            f"Your ownership claim for “{item.item_name}” was approved. "
            "An administrator will contact you to arrange collection.",
        )
        notify(
            db,
            item.user_id,
            "Claim approved for your found item",
            f"The ownership claim for the “{item.item_name}” you found was approved. "
            "Please coordinate the handover with the claimant or an administrator.",
        )
    else:
        claim.status = ClaimStatus.rejected
        claim.reviewed_by = admin.id
        claim.admin_remarks = payload.admin_remarks
        notify(
            db,
            claim.claimant_id,
            "Ownership claim not approved",
            f"Your ownership claim for “{item.item_name}” was not approved. "
            f"Administrator remarks: {payload.admin_remarks}",
        )

    db.commit()
    claim = _get_claim(db, claim.id)
    return serialize_claim(claim)
