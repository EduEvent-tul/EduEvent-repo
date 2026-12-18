# Identity & Administration — backend integration guide

Target: `EduEvent-tul/EduEvent-repo`, folder `eduevent-system/backend`
(checked against commit `8c85267`, "feat(frontend): add React skeleton, routing and module folders").

This folder (`backend/identity/`) is the only part owned by the Identity team. Everything in
sections 2–4 touches files **outside** this folder and has to be applied by whoever owns them
(integrator / the owning team). Nothing in this folder needs to change for the steps below.

## 1. What this folder provides

| Item | Purpose |
|---|---|
| `contracts.py` | **Public contract** for other modules: `IAuthApi`, `ICategoriesApi`, `IReportingMetricsApi`, `UserContext`, `CategoryDto`, `AuthenticationError`. No DB/FastAPI imports. |
| `dependencies.py` | FastAPI dependencies: `get_auth_api`, `get_categories_api`, `get_current_context`, `get_current_user`, `require_admin`, and the reporting providers (section 6). |
| `router.py`, `admin_router.py`, `categories_router.py`, `settings_router.py` | HTTP API (`/auth`, `/admin/...`, `/categories`, `/admin/settings`). |
| `models.py` | Tables `users`, `event_categories`, `system_settings`. |
| `services.py`, `repositories.py`, `schemas.py`, `security.py`, `reporting.py` | Implementation (private to Identity). |
| `migrations/001_identity_administration.sql` | One-off PostgreSQL schema script (section 3). |
| `tests/` | `test_contracts.py`, `test_reporting.py`, `test_identity_api.py`. |

Other modules must import **only** `identity.contracts` and `identity.dependencies`
(never `identity.services`, `identity.models`, `identity.repositories`).

## 2. Required changes outside `identity/`

The current GitHub version cannot import this folder as-is: `database.py` has no `ID_TYPE`
(`ImportError: cannot import name 'ID_TYPE'`), Identity's routers are not mounted, and
`events/models.py` declares the same `event_categories` table a second time
(`InvalidRequestError: Table 'event_categories' is already defined for this MetaData instance`).
The diffs below were applied to a copy of the GitHub version and tested.

### 2.1 `backend/database.py` — add the shared primary-key type

```diff
-from sqlalchemy import create_engine
+from sqlalchemy import BigInteger, Integer, create_engine
 ...
+# Shared primary-key type (BIGINT on PostgreSQL, INTEGER on SQLite so autoincrement works)
+ID_TYPE = BigInteger().with_variant(Integer, "sqlite")
```

(Put the `ID_TYPE` line anywhere after the imports, e.g. at the end of the file.)

### 2.2 `backend/main.py` — mount the routers and enable CORS

The frontend calls `http://localhost:8000/api` (`frontend/.env`, `src/api/client.js`), so the
Identity routers must be mounted with prefix `/api`; the browser also needs CORS for Vite.

```diff
 from fastapi import FastAPI
+from fastapi.middleware.cors import CORSMiddleware
+
+from identity.admin_router import router as identity_admin_router
+from identity.categories_router import router as identity_categories_router
+from identity.router import router as identity_auth_router
+from identity.settings_router import router as identity_settings_router
 ...
+app.add_middleware(
+    CORSMiddleware,
+    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
+    allow_credentials=True,
+    allow_methods=["*"],
+    allow_headers=["*"],
+)
+
+app.include_router(identity_auth_router, prefix="/api")
+app.include_router(identity_admin_router, prefix="/api")
+app.include_router(identity_categories_router, prefix="/api")
+app.include_router(identity_settings_router, prefix="/api")
```

(Replace the commented `# app.include_router(identity_router, prefix="/identity", ...)` line.
Add production origins to `allow_origins` when deploying.) The resulting paths are
`/api/auth/*`, `/api/admin/*`, `/api/categories*`, `/api/admin/settings*`.

### 2.3 `backend/events/models.py` — one shared `event_categories` table

Identity owns the categories dictionary (`identity.models.Category`, table `event_categories`).
Events must reuse it instead of declaring its own copy (same table name and columns; Identity
only adds a unique constraint on `name`, see section 3):

```diff
-class EventCategory(Base):
-    __tablename__ = "event_categories"
-
-    id = Column(BigInteger, primary_key=True, index=True)
-    name = Column(String(100), nullable=False)
+from identity.models import Category as EventCategory  # shared dictionary owned by Identity
```

Existing `EventCategory` references in Events keep working through the alias. Other modules
that need categories should use `ICategoriesApi` (section 5) rather than the model.

### 2.4 `backend/requirements.txt` — missing dependencies

The file is UTF-16 and currently lists only FastAPI/Pydantic/Uvicorn (it does not even contain
SQLAlchemy or python-dotenv, which `database.py` already imports). Add:

```
SQLAlchemy>=2.0,<3.0
psycopg2-binary>=2.9,<3.0
python-dotenv>=1.0,<2.0
email-validator>=2.0,<3.0
PyJWT>=2.8,<3.0
bcrypt>=4.0,<6.0
httpx>=0.27,<1.0
pytest>=8.0,<10.0
```

`httpx` and `pytest` are needed only for the tests (`fastapi.testclient`). Keep the file's
encoding consistent when editing (UTF-16 LE with BOM) or convert it to UTF-8; pip reads both.

### 2.5 `backend/.env` (not committed — create locally / set on the server)

```
DATABASE_URL=postgresql+psycopg2://USER:PASSWORD@HOST:5432/DBNAME
JWT_SECRET_KEY=<long random string>
ACCESS_TOKEN_EXPIRE_MINUTES=60
```

Generate the secret with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
If `JWT_SECRET_KEY` is missing, `security.py` falls back to a **dev-only default**, so it must
always be set outside local development. Optional: `JWT_ALGORITHM` (default `HS256`).

## 3. Database

Identity works with the ERD tables `users` and `event_categories` and adds `system_settings`
plus three columns on `users` (`is_active`, `created_at`, `updated_at`).

**Shared PostgreSQL database (recommended).** Run once, from `backend/`:

```bash
psql "$DATABASE_URL" -f identity/migrations/001_identity_administration.sql
```

(use a plain `postgresql://` URL for `psql`). The script is idempotent (`IF NOT EXISTS`), never
drops or alters existing columns, and adds case-insensitive unique indexes on `users.email`
and `event_categories.name`. SQLAlchemy's `create_all` does **not** add columns to existing
tables, so do not rely on it for a database that already has the ERD tables.

**Local SQLite / throw-away database.** Create the tables from the models. Either run once

```bash
python -c "from database import Base, engine; import identity.models; Base.metadata.create_all(bind=engine)"
```

or add a startup hook to `main.py`:

```python
from contextlib import asynccontextmanager
from database import Base, engine
import identity.models  # noqa: F401  (register tables)

@asynccontextmanager
async def lifespan(_):
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(..., lifespan=lifespan)
```

> Note: `migrations/001_identity_administration.sql` uses PostgreSQL syntax (`BIGSERIAL`,
> `ADD COLUMN IF NOT EXISTS`). It was **not** executed during verification (no PostgreSQL
> available); the SQLite path above was.

## 4. First administrator

Public registration always creates a `PARTICIPANT`, so the first admin is created directly.
From `backend/` (after the tables exist), edit the two constants and run:

```python
# create_admin_once.py  (run: python create_admin_once.py)
from database import SessionLocal
from identity.models import User
from identity.security import hash_password

EMAIL, PASSWORD = "admin@example.com", "ChangeMe123"   # password: 8–64 chars, letter + digit

db = SessionLocal()
try:
    if db.query(User).filter(User.email == EMAIL).first():
        print("already exists")
    else:
        db.add(User(email=EMAIL, first_name="System", last_name="Admin",
                    password_hash=hash_password(PASSWORD), role="ADMIN", is_active=True))
        db.commit()
        print("admin created")
finally:
    db.close()
```

(Do not commit this file with real credentials.) Afterwards admins promote other users via
`PATCH /api/admin/users/{id}/role` (`PARTICIPANT`, `ORGANIZER`, `ADMIN`).

## 5. How other modules use Identity

**Authenticate a request (HTTP endpoints):**

```python
from fastapi import APIRouter, Depends
from identity.contracts import UserContext
from identity.dependencies import get_current_context, require_admin

@router.post("/")
def create_event(payload: EventCreate, ctx: UserContext = Depends(get_current_context)):
    # ctx.user_id, ctx.role ("PARTICIPANT" | "ORGANIZER" | "ADMIN"), ctx.is_active
    ...
```

`get_current_context` reads `Authorization: Bearer <JWT>` and answers 401 for a missing,
invalid, expired or deactivated-user token; `require_admin` additionally answers 403 for
non-admins. Role and active flag are read from the database on every request.

**Use the interfaces (service layer, background jobs, tests):**

```python
from identity.contracts import IAuthApi, ICategoriesApi, AuthenticationError
from identity.dependencies import get_auth_api, get_categories_api

def endpoint(auth: IAuthApi = Depends(get_auth_api),
             categories: ICategoriesApi = Depends(get_categories_api)):
    try:
        ctx = auth.get_current_user(token)      # -> UserContext(user_id, role, is_active)
    except AuthenticationError:
        ...                                      # 401
    cats = categories.get_categories()           # -> list[CategoryDto(id, name)], sorted by name
```

**Testing another module without Identity's database:**
`app.dependency_overrides[get_current_context] = lambda: UserContext(1, "ORGANIZER", True)`
or `app.dependency_overrides[get_auth_api] = lambda: FakeAuthApi()` (override the dependency the
code under test actually uses).

## 6. Reporting: connecting Events / Enrollment / Attendance

`GET /api/admin/reports/summary` (admin only) aggregates statistics from the domain modules.
Identity makes **no HTTP calls**; it calls `IReportingMetricsApi.get_statistics()` on each
module that provides an implementation. A module without one is reported as
`"not_configured"` (and `"partial": true`); one that raises is `"unavailable"`; a non-dict
result is `"invalid_response"`. A failing module never breaks the report.

Today all three providers in `identity/dependencies.py` return `None`
(`get_events_metrics_api`, `get_enrollment_metrics_api`, `get_attendance_metrics_api`).

To connect a module, its team adds a class implementing the interface and returning
**aggregates only** (no personal data), with the keys it owns:

| Module | Keys |
|---|---|
| events | `event_count`, `category_popularity` `[{"category", "event_count"}]`, `organizer_activity` `[{"organizer_id", "event_count"}]` |
| enrollment | `registration_count`, `participant_activity` `[{"participant_id", "registration_count"}]` |
| attendance | `attendance_count`, `attendance_rate` (0–100 or 0–1) |

```python
# events/reporting_metrics.py  (Events team)
from identity.contracts import IReportingMetricsApi

class EventsReportingMetrics(IReportingMetricsApi):
    def __init__(self, db): self.db = db
    def get_statistics(self) -> dict:
        return {"event_count": ..., "category_popularity": [...], "organizer_activity": [...]}
```

Then Identity switches that provider **inside this folder** (`identity/dependencies.py`):

```python
def get_events_metrics_api(db: Session = Depends(get_db)) -> IReportingMetricsApi | None:
    from events.reporting_metrics import EventsReportingMetrics  # lazy: avoids circular imports
    return EventsReportingMetrics(db)
```

Keep the import inside the function; Events imports `identity.contracts`, so a top-level
import in the other direction could create a cycle.

## 7. Verify the integration

From `backend/` (with `DATABASE_URL` and `JWT_SECRET_KEY` set, e.g. `DATABASE_URL=sqlite:///./dev.db`):

```bash
pip install -r requirements.txt
uvicorn main:app --reload        # Swagger UI: http://localhost:8000/docs
python -m pytest identity/tests  # NOT plain `pytest` (see below)
```

Use `python -m pytest`: the tests do `from main import app` / `from database import ...`, and
only `python -m` puts `backend/` on `sys.path` (plain `pytest` fails at collection).

Result on a copy of the GitHub version with sections 2.1–2.3 applied and the packages from 2.4 installed (SQLite, Python 3.12):
**10 passed, 3 failed**. The 3 failures are known and not caused by the integration:

| Test | Why it fails |
|---|---|
| `test_verify_token_contract` | `POST /api/auth/verify` is documented in the old README and tested, but is not implemented in `router.py`. |
| `test_role_change_is_effective_for_existing_token` | Same: `GET /api/auth/context` is not implemented in `router.py`. |
| `test_events_metrics_api_returns_aggregates_only` | Needs the Events module to expose `/api/events/metrics/summary` and to import `events.models` in `main.py`; the GitHub Events module has neither. Expected to pass once Events provides it. |

Manual smoke test (verified): register → login → `GET /api/categories` → admin creates a
category (`POST /api/admin/categories`) → `GET /api/admin/reports/summary` returns all three
sources as `not_configured`; browser preflight from `http://localhost:5173` is accepted.

## 8. Notes and open items

- **Events endpoints are unauthenticated today** (`events/router.py` takes `organizer_id` from
  the request body). Events should switch to `Depends(get_current_context)` and use
  `ctx.user_id` as the organizer. Their router is also expected under `/api/events`
  (the commented line in `main.py` uses `/events`; the frontend base URL is `/api`).
- **Alembic scaffolding** (`migrations/env.py`, `migrations/versions/`) is not wired up and was
  not verified: `env.py` loads `.env` from `identity/` (not `backend/`), and the `alembic.ini`
  from the author's local project is not part of the GitHub version. Use the SQL script (section 3).
- The default `JWT_SECRET_KEY` is for local development only (section 2.5).
