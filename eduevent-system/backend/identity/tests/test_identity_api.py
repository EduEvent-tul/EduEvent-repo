import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db
from main import app
from identity.models import User
from identity.security import hash_password


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client, TestingSessionLocal
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


def register(client, email="person@example.com"):
    return client.post("/api/auth/register", json={
        "first_name": "Test",
        "last_name": "Person",
        "email": email,
        "password": "Password123",
    })


def login(client, email="person@example.com"):
    return client.post("/api/auth/login", json={"email": email, "password": "Password123"})


def test_registration_duplicate_and_password_policy(client):
    http, _ = client
    response = register(http)
    assert response.status_code == 201
    assert response.json()["role"] == "PARTICIPANT"
    assert "password_hash" not in response.json()
    assert register(http).status_code == 409
    invalid = http.post("/api/auth/register", json={
        "first_name": "Test", "last_name": "Person", "email": "bad@example.com", "password": "allletters"
    })
    assert invalid.status_code == 422


def test_login_profile_password_and_logout(client):
    http, _ = client
    assert register(http).status_code == 201
    auth = login(http)
    assert auth.status_code == 200
    token = auth.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    assert http.get("/api/auth/me", headers=headers).status_code == 200
    updated = http.patch("/api/auth/me", headers=headers, json={"first_name": "Updated"})
    assert updated.status_code == 200
    assert updated.json()["first_name"] == "Updated"
    changed = http.post("/api/auth/change-password", headers=headers, json={
        "current_password": "Password123", "new_password": "NewPassword456"
    })
    assert changed.status_code == 204
    assert http.post("/api/auth/logout", headers=headers).status_code == 204
    assert http.post("/api/auth/login", json={"email": "person@example.com", "password": "NewPassword456"}).status_code == 200


def test_admin_rbac_categories_users_and_settings(client):
    http, session_factory = client
    assert register(http).status_code == 201
    with session_factory() as db:
        admin = User(
            email="admin@example.com",
            password_hash=hash_password("AdminPass123"),
            first_name="System",
            last_name="Admin",
            role="ADMIN",
            is_active=True,
        )
        db.add(admin)
        db.commit()

    member_token = login(http).json()["access_token"]
    member_headers = {"Authorization": f"Bearer {member_token}"}
    assert http.get("/api/admin/users", headers=member_headers).status_code == 403

    admin_token = http.post("/api/auth/login", json={
        "email": "admin@example.com", "password": "AdminPass123"
    }).json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    users = http.get("/api/admin/users?search=person", headers=admin_headers)
    assert users.status_code == 200 and len(users.json()) == 1
    user_id = users.json()[0]["id"]

    category = http.post("/api/admin/categories", headers=admin_headers, json={"name": "Technology"})
    assert category.status_code == 201
    assert http.get("/api/categories").json()[0]["name"] == "Technology"
    assert http.post("/api/admin/categories", headers=admin_headers, json={"name": "Technology"}).status_code == 409

    setting = http.post("/api/admin/settings", headers=admin_headers, json={"key": "site_name", "value": "EduEvent"})
    assert setting.status_code == 201
    assert http.get("/api/admin/settings", headers=admin_headers).json()[0]["value"] == "EduEvent"

    deactivated = http.patch(f"/api/admin/users/{user_id}/status", headers=admin_headers, json={"is_active": False})
    assert deactivated.status_code == 200
    assert http.get("/api/auth/me", headers=member_headers).status_code == 401


def test_verify_token_contract(client):
    http, _ = client
    assert register(http).status_code == 201
    token = login(http).json()["access_token"]
    response = http.post("/api/auth/verify", json={"token": token})
    assert response.status_code == 200
    assert response.json()["role"] == "PARTICIPANT"
    assert http.post("/api/auth/verify", json={"token": "not-a-token"}).status_code == 401


def test_role_change_is_effective_for_existing_token(client):
    http, session_factory = client
    assert register(http).status_code == 201
    member_token = login(http).json()["access_token"]
    member_headers = {"Authorization": f"Bearer {member_token}"}
    with session_factory() as db:
        admin = User(
            email="admin2@example.com",
            password_hash=hash_password("AdminPass123"),
            first_name="System",
            last_name="Admin",
            role="ADMIN",
            is_active=True,
        )
        db.add(admin)
        db.commit()
    admin_token = http.post("/api/auth/login", json={
        "email": "admin2@example.com", "password": "AdminPass123"
    }).json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    member_id = http.get("/api/auth/me", headers=member_headers).json()["id"]
    changed = http.patch(f"/api/admin/users/{member_id}/role", headers=admin_headers, json={"role": "ORGANIZER"})
    assert changed.status_code == 200
    assert http.get("/api/auth/context", headers=member_headers).json()["role"] == "ORGANIZER"
    assert http.get("/api/admin/users", headers=member_headers).status_code == 403


def test_events_metrics_api_returns_aggregates_only(client):
    from datetime import datetime, timedelta, timezone
    from events.models import Event
    from identity.models import Category

    http, session_factory = client
    with session_factory() as db:
        user = User(
            email="organizer@example.com",
            password_hash=hash_password("Organizer123"),
            first_name="Event",
            last_name="Organizer",
            role="ORGANIZER",
            is_active=True,
        )
        category = Category(name="Science")
        db.add_all([user, category])
        db.commit()
        start = datetime.now(timezone.utc) + timedelta(days=1)
        db.add(Event(
            title="Test event",
            description="Aggregate test",
            start_time=start,
            end_time=start + timedelta(hours=1),
            location="Campus",
            max_capacity=20,
            status="published",
            category_id=category.id,
            organizer_id=user.id,
        ))
        db.commit()
        admin = User(
            email="metrics-admin@example.com",
            password_hash=hash_password("AdminPass123"),
            first_name="Metrics",
            last_name="Admin",
            role="ADMIN",
            is_active=True,
        )
        db.add(admin)
        db.commit()
    admin_token = http.post("/api/auth/login", json={
        "email": "metrics-admin@example.com", "password": "AdminPass123"
    }).json()["access_token"]
    response = http.get("/api/events/metrics/summary", headers={"Authorization": f"Bearer {admin_token}"})
    assert response.status_code == 200
    data = response.json()
    assert data["event_count"] == 1
    assert data["category_popularity"][0] == {"category": "Science", "event_count": 1}
    assert "email" not in str(data)
