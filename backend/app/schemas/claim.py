"""Ownership claim schemas."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator

from ..models.enums import ClaimStatus, ItemStatus
from .user import UserBrief


class ClaimCreate(BaseModel):
    found_item_id: int = Field(gt=0)
    proof_description: str = Field(min_length=10, max_length=3000)

    @model_validator(mode="after")
    def clean_proof(self):
        self.proof_description = self.proof_description.strip()
        if len(self.proof_description) < 10:
            raise ValueError("Please provide a little more detail as proof of ownership.")
        return self


class ClaimReview(BaseModel):
    status: Literal["approved", "rejected"]
    admin_remarks: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def require_rejection_reason(self):
        if self.admin_remarks is not None:
            self.admin_remarks = self.admin_remarks.strip() or None
        if self.status == "rejected" and not self.admin_remarks:
            raise ValueError("Please add a short reason when rejecting a claim.")
        return self


class ClaimItemBrief(BaseModel):
    id: int
    item_name: str
    category: str
    image_url: str | None = None
    status: ItemStatus


class ClaimOut(BaseModel):
    id: int
    found_item_id: int
    found_item: ClaimItemBrief
    claimant: UserBrief
    proof_description: str | None = None
    status: ClaimStatus
    admin_remarks: str | None = None
    reviewer: UserBrief | None = None
    created_at: datetime
    updated_at: datetime


class ClaimPage(BaseModel):
    items: list[ClaimOut]
    total: int
    page: int
    page_size: int
    pages: int
