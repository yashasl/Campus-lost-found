"""Found item report model."""
from datetime import date, datetime

from sqlalchemy import Date, DateTime, Enum as SAEnum, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base, utcnow
from .enums import ItemStatus


class FoundItem(Base):
    __tablename__ = "found_items"
    __table_args__ = (Index("ix_found_items_status_date", "status", "found_date"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    item_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    identifying_details: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    found_location: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    found_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[ItemStatus] = mapped_column(
        SAEnum(ItemStatus, native_enum=False, length=20, values_callable=lambda e: [x.value for x in e]),
        default=ItemStatus.pending,
        nullable=False,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    owner = relationship("User", back_populates="found_items")
    claims = relationship(
        "Claim", back_populates="found_item", cascade="all, delete-orphan", passive_deletes=True
    )
    matches = relationship(
        "ItemMatch",
        back_populates="found_item",
        foreign_keys="ItemMatch.found_item_id",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<FoundItem {self.id} {self.item_name!r}>"
