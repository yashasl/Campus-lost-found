"""End-to-end API tests for the main Campus Lost & Found workflows."""
from datetime import date, timedelta
from io import BytesIO
from uuid import uuid4

from PIL import Image

from app.database import SessionLocal
from app.models import User

TODAY = date.today()


def png_bytes() -> bytes:
    buffer = BytesIO()
    Image.new("RGB", (120, 120), (79, 70, 229)).save(buffer, format="PNG")
    return buffer.getvalue()


PASSWORD = "Secret123"


def register(client, role: str = "student"):
    suffix = uuid4().hex[:10]
    email = f"{role}-{suffix}@test.edu"
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": f"Test {role.title()} {suffix[:4]}",
            "email": email,
            "password": PASSWORD,
            "role": role,
        },
    )
    assert response.status_code == 201, response.text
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


def test_jwt_authentication(client, admin_headers):
    # The Google/Firebase endpoint is gone.
    assert client.post("/api/auth/firebase", json={"id_token": "x" * 20}).status_code == 404

    # Signup creates a student account and returns a working JWT.
    user, headers = register(client, "student")
    assert user["role"] == "student"
    assert user["email"].startswith("student-")

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["id"] == user["id"]

    # Passwords are hashed, never stored in plain text.
    with SessionLocal() as db:
        stored = db.get(User, user["id"])
        assert stored.hashed_password != PASSWORD
        assert stored.hashed_password.startswith("pbkdf2_sha256$")

    # Login works with the right password (email is case-insensitive).
    login = client.post(
        "/api/auth/login", json={"email": user["email"].upper(), "password": PASSWORD}
    )
    assert login.status_code == 200
    assert login.json()["user"]["id"] == user["id"]

    # Wrong password and unknown email are rejected with the same message.
    wrong = client.post("/api/auth/login", json={"email": user["email"], "password": "Nope12345"})
    unknown = client.post("/api/auth/login", json={"email": "nobody@test.edu", "password": PASSWORD})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["detail"] == unknown.json()["detail"]

    # Duplicate emails are rejected.
    duplicate = client.post(
        "/api/auth/register",
        json={"full_name": "Someone Else", "email": user["email"], "password": PASSWORD},
    )
    assert duplicate.status_code == 409

    # Weak passwords are rejected.
    weak = client.post(
        "/api/auth/register",
        json={"full_name": "Weak Pass", "email": "weak@test.edu", "password": "password"},
    )
    assert weak.status_code == 422

    # Users cannot sign themselves up as administrators.
    escalate = client.post(
        "/api/auth/register",
        json={
            "full_name": "Sneaky User",
            "email": f"sneaky-{uuid4().hex[:6]}@test.edu",
            "password": PASSWORD,
            "role": "admin",
        },
    )
    assert escalate.status_code == 422

    # The configured admin account logs in with the admin role.
    admin_me = client.get("/api/auth/me", headers=admin_headers)
    assert admin_me.status_code == 200
    assert admin_me.json()["role"] == "admin"

    # Invalid or missing tokens are rejected.
    assert client.get("/api/auth/me").status_code == 401
    assert client.get(
        "/api/auth/me", headers={"Authorization": "Bearer garbage-token"}
    ).status_code == 401

    # Deactivated accounts cannot sign in.
    deactivated_user, _ = register(client, "student")
    deactivate = client.patch(
        f"/api/admin/users/{deactivated_user['id']}",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert deactivate.status_code == 200
    blocked = client.post(
        "/api/auth/login", json={"email": deactivated_user["email"], "password": PASSWORD}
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
