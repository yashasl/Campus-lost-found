"""Ownership claim model."""
from datetime import datetime

from sqlalchemy import (
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base, utcnow
from .enums import ClaimStatus


class Claim(Base):
    __tablename__ = "claims"
    __table_args__ = (
        UniqueConstraint("found_item_id", "claimant_id", name="uq_claim_item_claimant"),
        Index("ix_claims_status_created", "status", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    found_item_id: Mapped[int] = mapped_column(
        ForeignKey("found_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    claimant_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    proof_description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[ClaimStatus] = mapped_column(
        SAEnum(ClaimStatus, native_enum=False, length=20, values_callable=lambda e: [x.value for x in e]),
        default=ClaimStatus.pending,
        nullable=False,
        index=True,
    )
    admin_remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    found_item = relationship("FoundItem", back_populates="claims")
    claimant = relationship("User", back_populates="claims", foreign_keys=[claimant_id])
    reviewer = relationship("User", back_populates="reviewed_claims", foreign_keys=[reviewed_by])

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Claim {self.id} item={self.found_item_id} status={self.status.value}>"
