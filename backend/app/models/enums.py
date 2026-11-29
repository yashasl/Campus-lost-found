"""Domain enums shared by models and schemas."""
from enum import Enum


class Role(str, Enum):
    student = "student"
    faculty = "faculty"
    admin = "admin"


class ItemStatus(str, Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"
    claimed = "claimed"
    recovered = "recovered"


class ClaimStatus(str, Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class MatchStatus(str, Enum):
    suggested = "suggested"
    dismissed = "dismissed"
    confirmed = "confirmed"
