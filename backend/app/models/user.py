"""User account model."""
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum as SAEnum, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base, utcnow
from .enums import Role


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    firebase_uid: Mapped[str | None] = mapped_column(
        String(255), unique=True, index=True, nullable=True
    )
    department: Mapped[str | None] = mapped_column(String(120), nullable=True)
    role: Mapped[Role] = mapped_column(
        SAEnum(Role, native_enum=False, length=20, values_callable=lambda e: [x.value for x in e]),
        default=Role.student,
        nullable=False,
        index=True,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    lost_items = relationship(
        "LostItem", back_populates="owner", cascade="all, delete-orphan", passive_deletes=True
    )
    found_items = relationship(
        "FoundItem", back_populates="owner", cascade="all, delete-orphan", passive_deletes=True
    )
    claims = relationship(
        "Claim",
        back_populates="claimant",
        foreign_keys="Claim.claimant_id",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    reviewed_claims = relationship(
        "Claim",
        back_populates="reviewer",
        foreign_keys="Claim.reviewed_by",
    )
    notifications = relationship(
        "Notification",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    @property
    def initials(self) -> str:
        parts = [part for part in self.full_name.split() if part]
        if not parts:
            return "U"
        return "".join(part[0].upper() for part in parts[:2])

    def __repr__(self) -> str:  # pragma: no cover
        return f"<User {self.id} {self.email} ({self.role.value})>"
