"""User and authentication schemas."""
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from ..models.enums import Role


class FirebaseLogin(BaseModel):
    """A Firebase ID token obtained from the frontend Google popup flow."""

    id_token: str = Field(min_length=10, max_length=10000)


class UserOut(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    department: str | None
    role: Role
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserBrief(BaseModel):
    id: int
    full_name: str
    department: str | None = None

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class AdminUserUpdate(BaseModel):
    is_active: bool | None = None
    role: Role | None = None
    department: str | None = Field(default=None, max_length=120)


class UserPage(BaseModel):
    items: list[UserOut]
    total: int
    page: int
    page_size: int
    pages: int
