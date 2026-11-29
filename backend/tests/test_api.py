"""End-to-end API tests for the main Campus Lost & Found workflows."""
from datetime import date, timedelta
from io import BytesIO
from uuid import uuid4

from PIL import Image

from app.constants import UNUSABLE_PASSWORD
from app.database import SessionLocal
from app.models import Role, User

TODAY = date.today()


def png_bytes() -> bytes:
    buffer = BytesIO()
    Image.new("RGB", (120, 120), (79, 70, 229)).save(buffer, format="PNG")
    return buffer.getvalue()


def register(client, role: str = "student"):
    suffix = uuid4().hex[:10]
    email = f"{role}-{suffix}@test.edu"
    response = client.post(
        "/api/auth/firebase",
        json={"id_token": f"test|{email}|Test {role.title()} {suffix[:4]}"},
    )
    assert response.status_code == 200, response.text
    payload = response.json()
    return payload["user"], {"Authorization": f"Bearer {payload['access_token']}"}


def create_lost(client, headers, *, name="Black Dell Laptop", category="Electronics", image=False):
    data = {
        "item_name": name,
        "category": category,
        "description": "A black laptop in a grey sleeve with a red fox sticker on the lid.",
        "lost_location": "Central Library second floor",
        "lost_date": (TODAY - timedelta(days=2)).isoformat(),
        "identifying_details": "Serial number ends in 7XQ and there is a red fox sticker.",
    }
    files = {"image": ("laptop.png", png_bytes(), "image/png")} if image else None
    response = client.post("/api/lost-items", data=data, files=files, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def create_found(client, headers, *, name="Dell Laptop Red Fox Sticker", category="Electronics"):
    data = {
        "item_name": name,
        "category": category,
        "description": "Found a black Dell laptop with a red fox sticker on a library desk.",
        "found_location": "Central Library second floor",
        "found_date": (TODAY - timedelta(days=1)).isoformat(),
        "identifying_details": "Kept at the library front desk. Verify the serial number.",
    }
    response = client.post("/api/found-items", data=data, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def test_health_and_public_stats(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"

    stats = client.get("/api/stats/public")
    assert stats.status_code == 200
    assert set(stats.json()) >= {"total_lost_items", "recovered_items", "active_members"}


def test_firebase_authentication(client, admin_headers):
    # Password endpoints are gone.
    assert client.post("/api/auth/login", json={"email": "x@test.edu", "password": "x"}).status_code == 404
    assert client.post("/api/auth/register", json={}).status_code == 404

    # New Google user is created as a student.
    user, headers = register(client, "student")
    assert user["role"] == "student"
    assert user["email"].startswith("student-")

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["id"] == user["id"]

    # Returning user is matched by Firebase UID, not duplicated.
    email = user["email"]
    again = client.post(
        "/api/auth/firebase",
        json={"id_token": f"test|{email}|Updated Name"},
    )
    assert again.status_code == 200
    assert again.json()["user"]["id"] == user["id"]

    # Admin emails are promoted automatically.
    admin_login = client.post(
        "/api/auth/firebase",
        json={"id_token": "test|admin@test.edu|Test Administrator"},
    )
    assert admin_login.status_code == 200
    assert admin_login.json()["user"]["role"] == "admin"

    # Unverified emails are rejected.
    unverified = client.post(
        "/api/auth/firebase",
        json={"id_token": "unverified|unverified@test.edu|Unverified"},
    )
    assert unverified.status_code == 403

    # Invalid tokens are rejected.
    invalid = client.post("/api/auth/firebase", json={"id_token": "garbage-token-123"})
    assert invalid.status_code == 401

    # A legacy password account is linked and stripped of its password.
    legacy_email = f"legacy-{uuid4().hex[:8]}@test.edu"
    with SessionLocal() as db:
        legacy = User(
            full_name="Legacy User",
            email=legacy_email,
            hashed_password="$argon2id$legacy-placeholder",
            role=Role.student,
            is_active=True,
        )
        db.add(legacy)
        db.commit()
        db.refresh(legacy)
        legacy_id = legacy.id

    linked = client.post(
        "/api/auth/firebase",
        json={"id_token": f"test|{legacy_email}|Legacy User"},
    )
    assert linked.status_code == 200
    assert linked.json()["user"]["id"] == legacy_id

    with SessionLocal() as db:
        linked_user = db.get(User, legacy_id)
        assert linked_user.firebase_uid == f"uid-{legacy_email}"
        assert linked_user.hashed_password == UNUSABLE_PASSWORD

    # Deactivated accounts cannot sign in.
    deactivated_user, _ = register(client, "student")
    deactivate = client.patch(
        f"/api/admin/users/{deactivated_user['id']}",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert deactivate.status_code == 200
    blocked = client.post(
        "/api/auth/firebase",
        json={"id_token": f"test|{deactivated_user['email']}|Deactivated User"},
    )
    assert blocked.status_code == 403


def test_moderation_privacy_and_matching(client, admin_headers):
    owner, owner_headers = register(client)
    finder, finder_headers = register(client, "faculty")
    observer, observer_headers = register(client)

    lost = create_lost(client, owner_headers, image=True)
    assert lost["status"] == "pending"
    assert lost["image_url"].startswith("/uploads/")
    assert lost["identifying_details"].startswith("Serial number")

    # Pending items are hidden from other users but visible in "my reports".
    public_list = client.get("/api/lost-items", headers=observer_headers)
    assert all(item["id"] != lost["id"] for item in public_list.json()["items"])
    mine = client.get("/api/lost-items?mine=true", headers=owner_headers)
    assert any(item["id"] == lost["id"] for item in mine.json()["items"])
    hidden_detail = client.get(f"/api/lost-items/{lost['id']}", headers=observer_headers)
    assert hidden_detail.status_code == 404

    admin_items = client.get("/api/admin/items?status=pending&item_type=lost", headers=admin_headers)
    assert admin_items.status_code == 200
    assert any(item["id"] == lost["id"] for item in admin_items.json()["items"])

    approve = client.put(
        f"/api/admin/items/{lost['id']}/approve?item_type=lost", headers=admin_headers
    )
    assert approve.status_code == 200, approve.text
    assert approve.json()["status"] == "approved"

    owner_detail = client.get(f"/api/lost-items/{lost['id']}", headers=owner_headers)
    assert owner_detail.json()["identifying_details"] is not None
    observer_detail = client.get(f"/api/lost-items/{lost['id']}", headers=observer_headers)
    assert observer_detail.status_code == 200
    assert observer_detail.json()["identifying_details"] is None

    found = create_found(client, finder_headers)
    assert found["status"] == "pending"
    found_approve = client.put(
        f"/api/admin/items/{found['id']}/approve?item_type=found", headers=admin_headers
    )
    assert found_approve.status_code == 200

    matches = client.get(f"/api/lost-items/{lost['id']}/matches", headers=owner_headers)
    assert matches.status_code == 200
    match_payload = matches.json()
    assert match_payload["total"] >= 1
    assert match_payload["matches"][0]["counterpart"]["id"] == found["id"]
    assert match_payload["matches"][0]["similarity_score"] > 0.35

    forbidden_matches = client.get(f"/api/lost-items/{lost['id']}/matches", headers=observer_headers)
    assert forbidden_matches.status_code == 403

    notifications = client.get("/api/notifications", headers=owner_headers)
    assert notifications.status_code == 200
    assert notifications.json()["unread_count"] >= 1
    assert any("match" in item["title"].lower() for item in notifications.json()["items"])

    dashboard = client.get("/api/users/dashboard", headers=owner_headers)
    assert dashboard.status_code == 200
    assert dashboard.json()["stats"]["lost_reports"] >= 1
    assert dashboard.json()["stats"]["potential_matches"] >= 1


def test_claim_workflow_and_notifications(client, admin_headers):
    claimant, claimant_headers = register(client)
    finder, finder_headers = register(client, "faculty")
    other, other_headers = register(client)

    found = create_found(client, finder_headers, name="Student ID Card", category="ID & Cards")
    client.put(f"/api/admin/items/{found['id']}/approve?item_type=found", headers=admin_headers)

    detail = client.get(f"/api/found-items/{found['id']}", headers=claimant_headers)
    assert detail.status_code == 200
    assert detail.json()["claimable"] is True
    assert detail.json()["identifying_details"] is None

    claim_payload = {
        "found_item_id": found["id"],
        "proof_description": (
            "My student ID number ends in 4821 and my name is on the card. "
            "I lost it near the Student Union help desk."
        ),
    }
    claim = client.post("/api/claims", json=claim_payload, headers=claimant_headers)
    assert claim.status_code == 201, claim.text
    claim_id = claim.json()["id"]
    assert claim.json()["status"] == "pending"
    assert claim.json()["proof_description"]

    own_claim = client.post("/api/claims", json=claim_payload, headers=claimant_headers)
    assert own_claim.status_code == 409

    finder_claim = client.post(
        "/api/claims",
        json={
            "found_item_id": found["id"],
            "proof_description": "This is my own item and I am trying to claim it back.",
        },
        headers=finder_headers,
    )
    assert finder_claim.status_code == 400

    admin_claim = client.post("/api/claims", json=claim_payload, headers=admin_headers)
    assert admin_claim.status_code == 403

    private_claim = client.get(f"/api/claims/{claim_id}", headers=other_headers)
    assert private_claim.status_code == 403

    my_claims = client.get("/api/claims/my-claims", headers=claimant_headers)
    assert my_claims.status_code == 200
    assert my_claims.json()["total"] == 1

    student_review = client.put(
        f"/api/claims/{claim_id}/review",
        json={"status": "approved", "admin_remarks": "Verified."},
        headers=claimant_headers,
    )
    assert student_review.status_code == 403

    admin_claims = client.get("/api/admin/claims?status=pending", headers=admin_headers)
    assert admin_claims.status_code == 200
    assert any(item["id"] == claim_id for item in admin_claims.json()["items"])

    approve = client.put(
        f"/api/claims/{claim_id}/review",
        json={"status": "approved", "admin_remarks": "Proof matches the item."},
        headers=admin_headers,
    )
    assert approve.status_code == 200, approve.text
    assert approve.json()["status"] == "approved"

    claimed_item = client.get(f"/api/found-items/{found['id']}", headers=finder_headers)
    assert claimed_item.json()["status"] == "claimed"

    notification_list = client.get("/api/notifications", headers=claimant_headers)
    assert any(
        "approved" in item["title"].lower() for item in notification_list.json()["items"]
    )
    first_notification = notification_list.json()["items"][0]
    marked = client.put(f"/api/notifications/{first_notification['id']}/read", headers=claimant_headers)
    assert marked.status_code == 200
    assert marked.json()["is_read"] is True
    marked_all = client.put("/api/notifications/read-all", headers=claimant_headers)
    assert marked_all.status_code == 200
    assert marked_all.json()["unread_count"] == 0

    recover = client.put(
        f"/api/admin/items/{found['id']}/recover?item_type=found", headers=admin_headers
    )
    assert recover.status_code == 200
    assert recover.json()["status"] == "recovered"

    second_claim = client.post("/api/claims", json=claim_payload, headers=claimant_headers)
    assert second_claim.status_code == 409


def test_admin_authorization_and_moderation_actions(client, admin_headers):
    student, student_headers = register(client)
    other, other_headers = register(client)

    assert client.get("/api/admin/dashboard", headers=student_headers).status_code == 403
    assert client.get("/api/admin/users", headers=student_headers).status_code == 403
    assert client.get("/api/admin/items", headers=student_headers).status_code == 403
    assert client.get("/api/admin/claims", headers=student_headers).status_code == 403

    dashboard = client.get("/api/admin/dashboard", headers=admin_headers)
    assert dashboard.status_code == 200
    data = dashboard.json()
    assert data["stats"]["total_users"] >= 2
    assert len(data["daily_activity"]) == 7
    assert isinstance(data["recent_activity"], list)

    item = create_lost(client, student_headers, name="Rejected Item For Test")
    reject = client.put(
        f"/api/admin/items/{item['id']}/reject?item_type=lost",
        json={"remarks": "Missing enough detail to verify."},
        headers=admin_headers,
    )
    assert reject.status_code == 200
    assert reject.json()["status"] == "rejected"

    owner_notifications = client.get("/api/notifications", headers=student_headers)
    assert any("rejected" in entry["title"].lower() for entry in owner_notifications.json()["items"])

    other_item = create_lost(client, student_headers, name="Someone Else Item")
    forbidden_delete = client.delete(f"/api/lost-items/{other_item['id']}", headers=other_headers)
    assert forbidden_delete.status_code == 403

    invalid_image = client.post(
        "/api/lost-items",
        data={
            "item_name": "Invalid Image Item",
            "category": "Other",
            "description": "This upload uses a fake image file and should be rejected.",
            "lost_location": "Test Location",
            "lost_date": TODAY.isoformat(),
        },
        files={"image": ("bad.png", b"not-an-image", "image/png")},
        headers=student_headers,
    )
    assert invalid_image.status_code == 400

    users = client.get("/api/admin/users?q=Test", headers=admin_headers)
    assert users.status_code == 200
    assert users.json()["total"] >= 1

    target = users.json()["items"][0]
    if target["id"] != student["id"]:
        toggled = client.patch(
            f"/api/admin/users/{target['id']}",
            json={"is_active": False},
            headers=admin_headers,
        )
        assert toggled.status_code == 200
        assert toggled.json()["is_active"] is False
