# Identity & Administration

Backend component of EduEvent (Modules 1 + 8): user accounts, authentication, role-based
access control, the event-category dictionary, system settings and aggregated admin reports.

It owns the tables `users`, `event_categories` and `system_settings`.
To wire it into the application (changes needed in `main.py`, `database.py`, etc.), see
[`INTEGRATION.md`](INTEGRATION.md).

## Folder layout

| Path | Purpose |
|---|---|
| `contracts.py` | **Public contract** for other modules: `IAuthApi`, `ICategoriesApi`, `IReportingMetricsApi`, `UserContext`, `CategoryDto`, `AuthenticationError` |
| `dependencies.py` | FastAPI dependencies for other modules (`get_current_context`, `require_admin`, `get_auth_api`, `get_categories_api`, reporting providers) |
| `router.py` | `/auth` — registration, login, own profile |
| `admin_router.py` | `/admin` — user management and reports |
| `categories_router.py` | `/categories` (public) and `/admin/categories` |
| `settings_router.py` | `/admin/settings` |
| `models.py`, `schemas.py` | SQLAlchemy models, Pydantic schemas |
| `services.py`, `repositories.py`, `security.py`, `reporting.py` | Implementation (private to Identity) |
| `migrations/001_identity_administration.sql` | PostgreSQL schema script (see *Database*) |
| `tests/` | `test_identity_api.py`, `test_contracts.py`, `test_reporting.py` |

## HTTP API

Paths are shown as mounted by the application, i.e. with the `/api` prefix.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register a participant (201; duplicate email → 409) |
| POST | `/api/auth/login` | Public | Issue an access JWT (default lifetime 60 min) |
| POST | `/api/auth/logout` | Authenticated | Stateless logout; the client discards the token |
| GET | `/api/auth/me` | Authenticated | Read own profile |
| PATCH | `/api/auth/me` | Authenticated | Update own first/last name |
| POST | `/api/auth/change-password` | Authenticated | Change password after confirming the current one |
| GET | `/api/categories` | Public | List categories (sorted by name) |
| GET | `/api/categories/{id}` | Public | Read one category |
| POST | `/api/admin/categories` | Admin | Create a category (duplicate → 409) |
| PATCH | `/api/admin/categories/{id}` | Admin | Rename a category |
| DELETE | `/api/admin/categories/{id}` | Admin | Delete a category (in use → 409) |
| GET | `/api/admin/users` | Admin | List/search users (`search`, `offset`, `limit`) |
| GET | `/api/admin/users/{id}` | Admin | User details |
| PATCH | `/api/admin/users/{id}/role` | Admin | Change a user's role |
| PATCH | `/api/admin/users/{id}/status` | Admin | Activate / deactivate an account |
| GET, POST | `/api/admin/settings` | Admin | List / create system settings |
| PATCH, DELETE | `/api/admin/settings/{key}` | Admin | Update / delete a setting |
| GET | `/api/admin/reports/summary` | Admin | Aggregated report from the domain modules |

Interactive documentation is available at `/docs` when the application runs.

### Authentication and roles

- Protected endpoints use `Authorization: Bearer <JWT>`. A missing, invalid, expired or
  deactivated-user token returns **401**; an insufficient role returns **403**.
- Roles: `PARTICIPANT`, `ORGANIZER`, `ADMIN`. Public registration always creates a
  `PARTICIPANT` and never accepts a role from the client. A guest is not persisted.
- The user's current role and active flag are read from the database on every protected
  request, so role changes and deactivation take effect immediately.
- An administrator cannot remove their own admin role or deactivate their own account (409).
- Passwords are stored as bcrypt hashes and never appear in responses.

## Using Identity from other modules

Other modules import **only** `identity.contracts` and `identity.dependencies`.

```python
from fastapi import Depends
from identity.contracts import UserContext, IAuthApi, ICategoriesApi, AuthenticationError
from identity.dependencies import get_current_context, require_admin, get_auth_api, get_categories_api

# 1) Protect an HTTP endpoint (reads the Authorization header, 401/403 handled)
def create_something(ctx: UserContext = Depends(get_current_context)):
    ctx.user_id, ctx.role, ctx.is_active

# 2) Use the interfaces (service layer, tests)
def other(auth: IAuthApi = Depends(get_auth_api), cats: ICategoriesApi = Depends(get_categories_api)):
    ctx = auth.get_current_user(token)    # raises AuthenticationError for a bad token
    categories = cats.get_categories()    # list[CategoryDto(id, name)], sorted by name
```

| Contract | Method | Result |
|---|---|---|
| `IAuthApi` | `get_current_user(token: str)` | `UserContext(user_id, role, is_active)`; raises `AuthenticationError` |
| `ICategoriesApi` | `get_categories()` | `list[CategoryDto(id, name)]` |
| `IReportingMetricsApi` | `get_statistics()` | `dict` of aggregate values (implemented by domain modules) |

In tests of another module, replace the dependency:
`app.dependency_overrides[get_current_context] = lambda: UserContext(1, "ORGANIZER", True)`.

## Reporting

`GET /api/admin/reports/summary` aggregates statistics from the Events, Enrollment and
Attendance modules. Identity never queries their tables and makes no HTTP calls: each module
implements `IReportingMetricsApi.get_statistics()` and Identity calls it through the providers
`get_events_metrics_api`, `get_enrollment_metrics_api`, `get_attendance_metrics_api` in
`dependencies.py` (they return `None` until a module provides an implementation).

A module returns **aggregate values only**, with the keys it owns:

```json
{
  "event_count": 12,
  "category_popularity": [{"category": "Workshop", "event_count": 5}],
  "organizer_activity": [{"organizer_id": 4, "event_count": 3}],
  "registration_count": 50,
  "participant_activity": [{"participant_id": 7, "registration_count": 4}],
  "attendance_count": 38,
  "attendance_rate": 76.0
}
```

The summary always contains all aggregates. Each source gets a status in `sources`:
`ok`, `not_configured` (no implementation), `unavailable` (the module raised an error) or
`invalid_response` (not a dict); if any source is not `ok`, `partial` is `true`. A failing module
never breaks the report. `attendance_rate` may be given as 0–100 or as a 0–1 fraction.
How to connect a module is described in `INTEGRATION.md` (section 6).

## Configuration

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | Database connection string (read by the shared `database.py`) |
| `JWT_SECRET_KEY` | Secret used to sign tokens. **Must be set outside local development**; a dev-only default is used otherwise |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token lifetime, default `60` |
| `JWT_ALGORITHM` | Signing algorithm, default `HS256` |

## Database

The component works with the ERD tables `users` and `event_categories` and adds `system_settings`
and three columns on `users` (`is_active`, `created_at`, `updated_at`).

For a shared PostgreSQL database that already contains the ERD tables, run the script once
(it is idempotent and does not drop or alter existing columns):

```bash
psql "$DATABASE_URL" -f identity/migrations/001_identity_administration.sql
```

`Base.metadata.create_all` creates missing tables but does **not** add columns to existing ones,
so it is only suitable for a fresh or local database. The `migrations/versions/` Alembic
scaffolding is not wired into the project; use the SQL script.

## Validation rules

- Names: 1–100 characters; category names: 2–100 characters.
- Email: valid, at most 255 characters, normalized to lowercase, unique.
- Password: 8–64 characters, at least one letter and one digit.
- Settings: key `[a-zA-Z0-9_.-]`, 1–100 characters; value up to 10 000 characters.
- Duplicate email / category / setting key: 409; invalid payload: 422.

## Tests

Run from `backend/` (use `python -m pytest`; plain `pytest` cannot import `main` and `database`):

```bash
python -m pytest identity/tests
```

`test_contracts.py` and `test_reporting.py` need only the shared `database.py`. `test_identity_api.py`
needs the assembled application (`main.py` with the Identity routers mounted).

Known gaps in `test_identity_api.py`: two tests call `/api/auth/verify` and `/api/auth/context`,
which are not implemented in `router.py`, and one test needs the Events module to expose
`/api/events/metrics/summary`.