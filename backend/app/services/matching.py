"""Explainable, modular lost/found matching.

The scorer is intentionally simple and deterministic so it can later be
replaced by an AI embedding model without changing the API surface.
"""
import re
from difflib import SequenceMatcher

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models.enums import ItemStatus, MatchStatus
from ..models.found_item import FoundItem
from ..models.item_match import ItemMatch
from ..models.lost_item import LostItem
from .notification import notify

STOPWORDS = {
    "the", "a", "an", "and", "or", "of", "to", "in", "on", "at", "for", "with", "my",
    "is", "it", "this", "that", "was", "were", "has", "have", "had", "i", "we", "me",
    "near", "around", "from", "by", "black", "blue", "red", "white", "green",
}
SIMILARITY_THRESHOLD = 0.35
MAX_MATCHES = 5


def _normalize(text: str | None) -> str:
    return re.sub(r"\s+", " ", (text or "").lower()).strip()


def _tokens(text: str | None) -> set[str]:
    return {
        token
        for token in re.findall(r"[a-z0-9]+", _normalize(text))
        if len(token) > 2 and token not in STOPWORDS
    }


def _jaccard(left: set[str], right: set[str]) -> float:
    if not left or not right:
        return 0.0
    return len(left & right) / len(left | right)


def _text_ratio(left: str | None, right: str | None) -> float:
    return SequenceMatcher(None, _normalize(left), _normalize(right)).ratio()


def compute_similarity(lost: LostItem, found: FoundItem) -> float:
    """Weighted similarity score between a lost report and a found report."""
    category_score = 0.35 if lost.category == found.category else 0.0
    name_score = 0.30 * _text_ratio(lost.item_name, found.item_name)
    description_score = 0.20 * _jaccard(
        _tokens(f"{lost.description} {lost.item_name}"),
        _tokens(f"{found.description} {found.item_name}"),
    )
    location_score = 0.10 * _text_ratio(lost.lost_location, found.found_location)

    day_gap = abs((lost.lost_date - found.found_date).days)
    if day_gap <= 3:
        date_score = 0.05
    elif day_gap <= 14:
        date_score = 0.035
    elif day_gap <= 30:
        date_score = 0.015
    else:
        date_score = 0.0

    return round(min(1.0, category_score + name_score + description_score + location_score + date_score), 4)


def _notify_match(db: Session, lost: LostItem, found: FoundItem) -> None:
    if lost.owner is not None and found.owner is not None:
        notify(
            db,
            lost.owner.id,
            "Potential match found",
            f"A found report for “{found.item_name}” may match your lost “{lost.item_name}”. "
            "Open your report to review the potential match.",
        )
        notify(
            db,
            found.owner.id,
            "Potential match found",
            f"A lost report for “{lost.item_name}” may match the “{found.item_name}” you found. "
            "Open your report to review the potential match.",
        )


def refresh_matches_for_item(db: Session, item_type: str, item: LostItem | FoundItem) -> int:
    """Recompute potential matches for one approved item.

    Returns the number of active matches. Existing rows are updated, stale rows
    are removed and notifications are only sent for newly discovered pairs.
    """
    if item.status != ItemStatus.approved:
        delete_matches_for_item(db, item_type, item.id)
        return 0

    if item_type == "lost":
        candidates = db.scalars(
            select(FoundItem).where(
                FoundItem.status == ItemStatus.approved,
                FoundItem.user_id != item.user_id,
            )
        ).all()
        existing = {
            match.found_item_id: match
            for match in db.scalars(select(ItemMatch).where(ItemMatch.lost_item_id == item.id)).all()
        }
    else:
        candidates = db.scalars(
            select(LostItem).where(
                LostItem.status == ItemStatus.approved,
                LostItem.user_id != item.user_id,
            )
        ).all()
        existing = {
            match.lost_item_id: match
            for match in db.scalars(select(ItemMatch).where(ItemMatch.found_item_id == item.id)).all()
        }

    scored: list[tuple[float, LostItem | FoundItem]] = []
    for candidate in candidates:
        lost, found = (item, candidate) if item_type == "lost" else (candidate, item)
        score = compute_similarity(lost, found)
        if score >= SIMILARITY_THRESHOLD:
            scored.append((score, candidate))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    scored = scored[:MAX_MATCHES]
    keep_ids: set[int] = set()

    for score, candidate in scored:
        candidate_id = candidate.id
        keep_ids.add(candidate_id)
        match = existing.get(candidate_id)
        if match is None:
            if item_type == "lost":
                lost, found = item, candidate
                match = ItemMatch(lost_item_id=lost.id, found_item_id=found.id)
            else:
                lost, found = candidate, item
                match = ItemMatch(lost_item_id=lost.id, found_item_id=found.id)
            match.similarity_score = score
            match.status = MatchStatus.suggested
            db.add(match)
            _notify_match(db, lost, found)
        else:
            match.similarity_score = score

    for candidate_id, match in existing.items():
        if candidate_id not in keep_ids:
            db.delete(match)

    db.flush()
    return len(keep_ids)


def delete_matches_for_item(db: Session, item_type: str, item_id: int) -> None:
    column = ItemMatch.lost_item_id if item_type == "lost" else ItemMatch.found_item_id
    matches = db.scalars(select(ItemMatch).where(column == item_id)).all()
    for match in matches:
        db.delete(match)
    db.flush()


def get_matches_for_item(db: Session, item_type: str, item_id: int) -> list[ItemMatch]:
    column = ItemMatch.lost_item_id if item_type == "lost" else ItemMatch.found_item_id
    return list(
        db.scalars(
            select(ItemMatch)
            .where(column == item_id)
            .order_by(ItemMatch.similarity_score.desc())
        ).all()
    )
