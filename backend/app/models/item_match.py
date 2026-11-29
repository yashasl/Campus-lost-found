"""Potential lost/found item match produced by the matching service."""
from datetime import datetime

from sqlalchemy import (
    DateTime,
    Enum as SAEnum,
    Float,
    ForeignKey,
    Index,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base, utcnow
from .enums import MatchStatus


class ItemMatch(Base):
    __tablename__ = "item_matches"
    __table_args__ = (
        UniqueConstraint("lost_item_id", "found_item_id", name="uq_match_pair"),
        Index("ix_matches_score", "similarity_score"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    lost_item_id: Mapped[int] = mapped_column(
        ForeignKey("lost_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    found_item_id: Mapped[int] = mapped_column(
        ForeignKey("found_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    similarity_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    status: Mapped[MatchStatus] = mapped_column(
        SAEnum(MatchStatus, native_enum=False, length=20, values_callable=lambda e: [x.value for x in e]),
        default=MatchStatus.suggested,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    lost_item = relationship("LostItem", back_populates="matches", foreign_keys=[lost_item_id])
    found_item = relationship("FoundItem", back_populates="matches", foreign_keys=[found_item_id])

    def __repr__(self) -> str:  # pragma: no cover
        return f"<ItemMatch {self.id} score={self.similarity_score:.2f}>"
