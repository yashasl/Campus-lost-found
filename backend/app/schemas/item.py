"""Lost/found item and matching schemas."""
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from ..models.enums import ClaimStatus, ItemStatus, MatchStatus
from .user import UserBrief


class LostItemOut(BaseModel):
    id: int
    item_type: Literal["lost"] = "lost"
    user_id: int
    item_name: str
    category: str
    description: str
    identifying_details: str | None = None
    image_url: str | None = None
    lost_location: str
    lost_date: date
    status: ItemStatus
    created_at: datetime
    updated_at: datetime
    owner: UserBrief
    is_owner: bool = False

    model_config = ConfigDict(from_attributes=True)


class FoundItemOut(BaseModel):
    id: int
    item_type: Literal["found"] = "found"
    user_id: int
    item_name: str
    category: str
    description: str
    identifying_details: str | None = None
    image_url: str | None = None
    found_location: str
    found_date: date
    status: ItemStatus
    created_at: datetime
    updated_at: datetime
    owner: UserBrief
    is_owner: bool = False
    claim_count: int = 0
    my_claim_status: ClaimStatus | None = None
    claimable: bool = False

    model_config = ConfigDict(from_attributes=True)


class LostItemsPage(BaseModel):
    items: list[LostItemOut]
    total: int
    page: int
    page_size: int
    pages: int


class FoundItemsPage(BaseModel):
    items: list[FoundItemOut]
    total: int
    page: int
    page_size: int
    pages: int


class MatchCounterpart(BaseModel):
    id: int
    item_type: Literal["lost", "found"]
    item_name: str
    category: str
    description: str
    location: str
    item_date: date
    image_url: str | None = None
    status: ItemStatus


class ItemMatchOut(BaseModel):
    id: int
    similarity_score: float = Field(ge=0, le=1)
    status: MatchStatus
    created_at: datetime
    counterpart: MatchCounterpart


class ItemMatchList(BaseModel):
    matches: list[ItemMatchOut]
    total: int
