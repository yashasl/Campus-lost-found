"""Seed the database with an administrator and optional demo data.

Usage (from the backend directory):
    python seed.py          # seed administrators only
    python seed.py --demo   # administrators + demo users, reports, claims and matches
"""
import argparse
from datetime import date, timedelta

from sqlalchemy import func, select

from app.config import settings
from app.constants import UNUSABLE_PASSWORD
from app.database import Base, SessionLocal, engine
from app.models import Claim, FoundItem, LostItem, Role, User
from app.models.enums import ClaimStatus, ItemStatus
from app.services.matching import refresh_matches_for_item
from app.services.notification import notify, notify_admins

DEMO_USERS = [
    {
        "full_name": "Aisha Sharma",
        "email": "student@campus.edu",
        "department": "Computer Science",
        "role": Role.student,
    },
    {
        "full_name": "Dr. Marcus Lee",
        "email": "faculty@campus.edu",
        "department": "Physics",
        "role": Role.faculty,
    },
    {
        "full_name": "Diego Martinez",
        "email": "diego@campus.edu",
        "department": "Mechanical Engineering",
        "role": Role.student,
    },
]


def get_or_create_user(db, data: dict) -> User:
    email = data["email"].strip().lower()
    user = db.scalar(select(User).where(func.lower(User.email) == email))
    if user is None:
        user = User(
            full_name=data["full_name"],
            email=email,
            hashed_password=UNUSABLE_PASSWORD,
            department=data.get("department"),
            role=data.get("role", Role.student),
            is_active=True,
        )
        db.add(user)
        db.flush()
    return user


def seed_admins(db) -> list[User]:
    admins: list[User] = []
    for email in settings.admin_email_list:
        admins.append(
            get_or_create_user(
                db,
                {
                    "full_name": "Campus Administrator",
                    "email": email,
                    "department": "Administration",
                    "role": Role.admin,
                },
            )
        )
    return admins


def get_or_create_item(db, model, owner: User, data: dict):
    item = db.scalar(
        select(model).where(model.user_id == owner.id, model.item_name == data["item_name"])
    )
    if item is None:
        item = model(user_id=owner.id, **data)
        db.add(item)
        db.flush()
    return item


def seed_demo(db) -> None:
    users = {data["email"]: get_or_create_user(db, data) for data in DEMO_USERS}
    aisha = users["student@campus.edu"]
    marcus = users["faculty@campus.edu"]
    diego = users["diego@campus.edu"]
    admin = db.scalar(select(User).where(User.role == Role.admin).order_by(User.id))
    today = date.today()

    lost_items = [
        {
            "owner": aisha,
            "item_name": "Black Dell XPS 13 Laptop",
            "category": "Electronics",
            "description": (
                "Slim black Dell XPS 13 laptop in a grey sleeve. Lost somewhere between the "
                "Central Library second floor and the engineering block."
            ),
            "identifying_details": (
                "Serial number ends in 7XQ. There is a red fox sticker on the lid and a "
                "small dent on the bottom-left corner."
            ),
            "lost_location": "Central Library, 2nd floor",
            "lost_date": today - timedelta(days=2),
            "status": ItemStatus.approved,
        },
        {
            "owner": aisha,
            "item_name": "Student ID Card - Aisha Sharma",
            "category": "ID & Cards",
            "description": (
                "College student ID card with a blue lanyard. Lost after the student union "
                "club fair."
            ),
            "identifying_details": "Student ID number ends in 4821. Photo shows a navy blue shirt.",
            "lost_location": "Student Union Building",
            "lost_date": today - timedelta(days=5),
            "status": ItemStatus.approved,
        },
        {
            "owner": marcus,
            "item_name": "Blue Hydro Flask Water Bottle",
            "category": "Accessories",
            "description": (
                "Matte navy-blue Hydro Flask with a dent near the base and a physics club sticker."
            ),
            "identifying_details": "There are initials M.L. engraved on the bottom.",
            "lost_location": "Engineering Block C, Room 204",
            "lost_date": today - timedelta(days=1),
            "status": ItemStatus.pending,
        },
    ]

    found_items = [
        {
            "owner": diego,
            "item_name": "Dell Laptop with Red Fox Sticker",
            "category": "Electronics",
            "description": (
                "Found a black Dell laptop in a grey sleeve on a study desk at the Central "
                "Library. It has a red fox sticker on the lid."
            ),
            "identifying_details": (
                "Currently secured at the library front desk. Owner must confirm the serial "
                "number before collection."
            ),
            "found_location": "Central Library, 2nd floor",
            "found_date": today - timedelta(days=1),
            "status": ItemStatus.approved,
        },
        {
            "owner": marcus,
            "item_name": "Set of Keys with Blue Lanyard",
            "category": "Keys",
            "description": (
                "Three keys on a blue lanyard found near the tennis courts at the Sports Complex."
            ),
            "identifying_details": "One key has a small silver tag with a number ending in 19.",
            "found_location": "Sports Complex",
            "found_date": today - timedelta(days=3),
            "status": ItemStatus.claimed,
        },
        {
            "owner": diego,
            "item_name": "Student ID Card",
            "category": "ID & Cards",
            "description": (
                "A student ID card was handed in at the Student Union help desk. The name is "
                "partially visible on the card."
            ),
            "identifying_details": "Verify the full name and student ID number at the help desk.",
            "found_location": "Student Union Building",
            "found_date": today - timedelta(days=4),
            "status": ItemStatus.approved,
        },
        {
            "owner": diego,
            "item_name": "AirPods Pro Case",
            "category": "Electronics",
            "description": "White AirPods Pro charging case found on a table in the campus cafeteria.",
            "identifying_details": "Engraved initials on the back of the case.",
            "found_location": "Campus Cafeteria",
            "found_date": today,
            "status": ItemStatus.pending,
        },
    ]

    for data in lost_items:
        owner = data.pop("owner")
        get_or_create_item(db, LostItem, owner, data)
    for data in found_items:
        owner = data.pop("owner")
        get_or_create_item(db, FoundItem, owner, data)
    db.commit()

    # Generate potential matches for all approved items.
    for lost in db.scalars(select(LostItem).where(LostItem.status == ItemStatus.approved)).all():
        refresh_matches_for_item(db, "lost", lost)
    for found in db.scalars(select(FoundItem).where(FoundItem.status == ItemStatus.approved)).all():
        refresh_matches_for_item(db, "found", found)
    db.commit()

    # Pending claim for the student ID card.
    id_card = db.scalar(
        select(FoundItem).where(
            FoundItem.user_id == diego.id, FoundItem.item_name == "Student ID Card"
        )
    )
    if id_card and not db.scalar(
        select(Claim).where(Claim.found_item_id == id_card.id, Claim.claimant_id == aisha.id)
    ):
        claim = Claim(
            found_item_id=id_card.id,
            claimant_id=aisha.id,
            proof_description=(
                "My name is Aisha Sharma and my student ID number ends in 4821. The card has a "
                "blue lanyard and my photo in a navy blue shirt. I lost it after the club fair."
            ),
            status=ClaimStatus.pending,
        )
        db.add(claim)
        db.flush()
        notify_admins(
            db,
            "New ownership claim",
            f"{aisha.full_name} submitted an ownership claim for “{id_card.item_name}”. Review the proof.",
        )
        notify(
            db,
            id_card.user_id,
            "Ownership claim submitted",
            f"Someone submitted an ownership claim for the “{id_card.item_name}” you found.",
        )

    # Approved claim for the keys, with the found item marked as claimed.
    keys = db.scalar(
        select(FoundItem).where(
            FoundItem.user_id == marcus.id, FoundItem.item_name == "Set of Keys with Blue Lanyard"
        )
    )
    if keys and not db.scalar(
        select(Claim).where(Claim.found_item_id == keys.id, Claim.claimant_id == aisha.id)
    ):
        approved_claim = Claim(
            found_item_id=keys.id,
            claimant_id=aisha.id,
            proof_description=(
                "The blue lanyard is from the computer science society and the silver tag ends in 19. "
                "I lost the keys at the tennis courts after practice."
            ),
            status=ClaimStatus.approved,
            reviewed_by=admin.id if admin else None,
            admin_remarks="Proof matches the description. Please collect from the sports office.",
        )
        db.add(approved_claim)
        notify(
            db,
            aisha.id,
            "Ownership claim approved",
            f"Your ownership claim for “{keys.item_name}” was approved. Please collect it from the sports office.",
        )
        notify(
            db,
            marcus.id,
            "Claim approved for your found item",
            f"The ownership claim for the “{keys.item_name}” you found was approved.",
        )

    # A friendly notification so the dashboard is not empty on first login.
    notify(
        db,
        aisha.id,
        "Welcome to Campus Lost & Found",
        "Your account is ready. Report a lost item or browse found items to get started.",
    )
    notify(
        db,
        marcus.id,
        "Welcome to Campus Lost & Found",
        "Thank you for helping students recover their belongings.",
    )
    notify(
        db,
        diego.id,
        "Welcome to Campus Lost & Found",
        "Thank you for reporting found items. The campus community appreciates it.",
    )

    db.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed the Campus Lost & Found database.")
    parser.add_argument("--demo", action="store_true", help="Also create demo users and reports.")
    args = parser.parse_args()

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        admins = seed_admins(db)
        db.commit()
        if args.demo:
            seed_demo(db)
            print("Demo data ready.")
            print("  Sign in with Google to access the app.")
            print("  Demo report owners: student@campus.edu, faculty@campus.edu, diego@campus.edu")
        else:
            print("Database ready. Sign in with Google to access the app.")

    if admins:
        print("  Administrator emails:", ", ".join(user.email for user in admins))
    else:
        print("  No administrators configured. Set ADMIN_EMAILS in backend/.env.")


if __name__ == "__main__":
    main()
