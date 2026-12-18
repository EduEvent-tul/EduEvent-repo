"""Authentication and role dependencies shared with other components."""

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from database import get_db
from .contracts import AuthenticationError, IAuthApi, ICategoriesApi, IReportingMetricsApi, UserContext
from .models import User
from .reporting import ReportService
from .services import CategoryService, IdentityService

bearer_scheme = HTTPBearer(auto_error=False)


# --- Providers of the public Identity contracts for other modules -------------
# Usage in another module:
#     from identity.contracts import IAuthApi
#     from identity.dependencies import get_auth_api
#     def endpoint(auth: IAuthApi = Depends(get_auth_api)): ...
# In tests: app.dependency_overrides[get_auth_api] = lambda: FakeAuthApi()

def get_auth_api(db: Session = Depends(get_db)) -> IAuthApi:
    return IdentityService(db)


def get_categories_api(db: Session = Depends(get_db)) -> ICategoriesApi:
    return CategoryService(db)


# --- Reporting: one provider per domain module -------------------------------
# The domain modules do not implement IReportingMetricsApi yet, so these return None
# (the report marks such a source as "not_configured"). When a module gets its
# implementation, change ONLY its provider, e.g. for Events:
#     def get_events_metrics_api(db: Session = Depends(get_db)) -> IReportingMetricsApi | None:
#         return EventsReportingMetrics(db)

def get_events_metrics_api() -> IReportingMetricsApi | None:
    return None


def get_enrollment_metrics_api() -> IReportingMetricsApi | None:
    return None


def get_attendance_metrics_api() -> IReportingMetricsApi | None:
    return None


def get_report_service(
    events: IReportingMetricsApi | None = Depends(get_events_metrics_api),
    enrollment: IReportingMetricsApi | None = Depends(get_enrollment_metrics_api),
    attendance: IReportingMetricsApi | None = Depends(get_attendance_metrics_api),
) -> ReportService:
    return ReportService({"events": events, "enrollment": enrollment, "attendance": attendance})


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Bearer token required")
    try:
        return IdentityService(db).authenticate(credentials.credentials)
    except AuthenticationError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc))


def get_current_context(current_user: User = Depends(get_current_user)) -> UserContext:
    return UserContext(user_id=current_user.id, role=current_user.role, is_active=current_user.is_active)


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="System Administrator role required")
    return current_user