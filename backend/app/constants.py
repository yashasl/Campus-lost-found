"""Shared constants."""
from enum import Enum


class ItemCategory(str, Enum):
    electronics = "Electronics"
    books = "Books & Notes"
    id_cards = "ID & Cards"
    keys = "Keys"
    bags = "Bags & Backpacks"
    clothing = "Clothing"
    accessories = "Accessories"
    sports = "Sports & Fitness"
    other = "Other"


CATEGORY_VALUES: list[str] = [category.value for category in ItemCategory]
