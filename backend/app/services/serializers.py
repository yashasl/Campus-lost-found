"""Convert ORM objects into API-shaped dictionaries with privacy rules applied."""
from ..models.claim import Claim
from ..models.found_item import FoundItem
from ..models.item_match import ItemMatch
from ..models.lost_item import LostItem
from ..models.user import User


def user_brief(user: User) -> dict:
    return {"id": user.id, "full_name": user.full_name, "department": user.department}


def serialize_lost(item: LostItem, viewer: User, *, include_private: bool = False) -> dict:
    is_owner = viewer.id == item.user_id
    return {
        "id": item.id,
        "item_type": "lost",
        "user_id": item.user_id,
        "item_name": item.item_name,
        "category": item.category,
        "description": item.description,
        "identifying_details": item.identifying_details if include_private else None,
        "image_url": item.image_path,
        "lost_location": item.lost_location,
        "lost_date": item.lost_date,
        "status": item.status,
        "created_at": item.created_at,
        "updated_at": item.updated_at,
        "owner": user_brief(item.owner),
        "is_owner": is_owner,
    }


def serialize_found(
    item: FoundItem,
    viewer: User,
    *,
    include_private: bool = False,
    claim_count: int = 0,
    my_claim_status=None,
    claimable: bool = False,
) -> dict:
    is_owner = viewer.id == item.user_id
    return {
        "id": item.id,
        "item_type": "found",
        "user_id": item.user_id,
        "item_name": item.item_name,
        "category": item.category,
        "description": item.description,
        "identifying_details": item.identifying_details if include_private else None,
        "image_url": item.image_path,
        "found_location": item.found_location,
        "found_date": item.found_date,
        "status": item.status,
        "created_at": item.created_at,
        "updated_at": item.updated_at,
        "owner": user_brief(item.owner),
        "is_owner": is_owner,
        "claim_count": claim_count,
        "my_claim_status": my_claim_status,
        "claimable": claimable,
    }


def serialize_claim(claim: Claim, *, include_proof: bool = True) -> dict:
    return {
        "id": claim.id,
        "found_item_id": claim.found_item_id,
        "found_item": {
            "id": claim.found_item.id,
            "item_name": claim.found_item.item_name,
            "category": claim.found_item.category,
            "image_url": claim.found_item.image_path,
            "status": claim.found_item.status,
        },
        "claimant": user_brief(claim.claimant),
        "proof_description": claim.proof_description if include_proof else None,
        "status": claim.status,
        "admin_remarks": claim.admin_remarks,
        "reviewer": user_brief(claim.reviewer) if claim.reviewer else None,
        "created_at": claim.created_at,
        "updated_at": claim.updated_at,
    }


def serialize_match(match: ItemMatch, item_type: str) -> dict:
    if item_type == "lost":
        counterpart = match.found_item
        return {
            "id": match.id,
            "similarity_score": round(match.similarity_score, 4),
            "status": match.status,
            "created_at": match.created_at,
            "counterpart": {
                "id": counterpart.id,
                "item_type": "found",
                "item_name": counterpart.item_name,
                "category": counterpart.category,
                "description": counterpart.description,
                "location": counterpart.found_location,
                "item_date": counterpart.found_date,
                "image_url": counterpart.image_path,
                "status": counterpart.status,
            },
        }
    counterpart = match.lost_item
    return {
        "id": match.id,
        "similarity_score": round(match.similarity_score, 4),
        "status": match.status,
        "created_at": match.created_at,
        "counterpart": {
            "id": counterpart.id,
            "item_type": "lost",
            "item_name": counterpart.item_name,
            "category": counterpart.category,
            "description": counterpart.description,
            "location": counterpart.lost_location,
            "item_date": counterpart.lost_date,
            "image_url": counterpart.image_path,
            "status": counterpart.status,
        },
    }


def serialize_admin_item(item: LostItem | FoundItem, item_type: str) -> dict:
    return {
        "id": item.id,
        "item_type": item_type,
        "item_name": item.item_name,
        "category": item.category,
        "description": item.description,
        "identifying_details": item.identifying_details,
        "image_url": item.image_path,
        "location": item.lost_location if item_type == "lost" else item.found_location,
        "item_date": item.lost_date if item_type == "lost" else item.found_date,
        "status": item.status,
        "owner": user_brief(item.owner),
        "created_at": item.created_at,
    }
