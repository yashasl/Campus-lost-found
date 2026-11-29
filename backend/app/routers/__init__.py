"""API router package."""
from . import admin, auth, claims, found_items, lost_items, notifications, users

__all__ = [
    "admin",
    "auth",
    "claims",
    "found_items",
    "lost_items",
    "notifications",
    "users",
]
