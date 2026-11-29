"""Validation helpers shared by lost and found item routers."""
import re
from datetime import date, timedelta

from fastapi import HTTPException, status

from ..constants import CATEGORY_VALUES


def _clean(value: str | None) -> str:
    return " ".join((value or "").split())


def validate_item_fields(
    *,
    item_name: str,
    category: str,
    description: str,
    location: str,
    item_date: date,
    identifying_details: str | None = None,
) -> dict:
    """Return cleaned values or raise a 422 with a helpful message."""
    cleaned_name = _clean(item_name)
    cleaned_category = _clean(category)
    cleaned_description = (description or "").strip()
    cleaned_location = _clean(location)
    cleaned_details = (identifying_details or "").strip() or None

    if len(cleaned_name) < 2:
        raise HTTPException(status_code=422, detail="Item name must be at least 2 characters.")
    if len(cleaned_name) > 120:
        raise HTTPException(status_code=422, detail="Item name must be 120 characters or fewer.")
    if cleaned_category not in CATEGORY_VALUES:
        raise HTTPException(status_code=422, detail="Please choose a valid item category.")
    if len(cleaned_description) < 10:
        raise HTTPException(status_code=422, detail="Description must be at least 10 characters.")
    if len(cleaned_description) > 3000:
        raise HTTPException(status_code=422, detail="Description must be 3000 characters or fewer.")
    if len(cleaned_location) < 2:
        raise HTTPException(status_code=422, detail="Please enter where the item was lost or found.")
    if len(cleaned_location) > 200:
        raise HTTPException(status_code=422, detail="Location must be 200 characters or fewer.")
    if cleaned_details and len(cleaned_details) > 1000:
        raise HTTPException(status_code=422, detail="Identifying details must be 1000 characters or fewer.")

    today = date.today()
    if item_date > today:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="The date cannot be in the future.",
        )
    if item_date < today - timedelta(days=365 * 20):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please choose a date within the last 20 years.",
        )

    return {
        "item_name": cleaned_name,
        "category": cleaned_category,
        "description": cleaned_description,
        "identifying_details": cleaned_details,
        "location": cleaned_location,
        "item_date": item_date,
    }


def normalize_email(email: str) -> str:
    return email.strip().lower()


def is_valid_college_email(email: str, domain: str) -> bool:
    pattern = rf"^[^@\s]+@{re.escape(domain.strip().lower())}$"
    return bool(re.match(pattern, email.lower()))
