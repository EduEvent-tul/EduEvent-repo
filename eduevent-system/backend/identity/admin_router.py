"""Administrator-only user management and aggregated reports."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from database import get_db
from . import schemas
from .dependencies import get_report_service, require_admin
from .models import User
from .reporting import ReportService
from .services import AdminService, ConflictError, NotFoundError

router = APIRouter(prefix="/admin", tags=["Administration"])


def _service_error(exc: Exception):
    if isinstance(exc, NotFoundError):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    raise exc


@router.get("/users", response_model=list[schemas.UserResponse])
def list_users(
    search: str | None = Query(default=None, max_length=255),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=200),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).list_users(search=search, offset=offset, limit=limit)


@router.get("/users/{user_id}", response_model=schemas.UserResponse)
def get_user(user_id: int, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    try:
        return AdminService(db).get_user(user_id)
    except NotFoundError as exc:
        _service_error(exc)


@router.patch("/users/{user_id}/role", response_model=schemas.UserResponse)
def change_user_role(
    user_id: int,
    payload: schemas.RoleUpdateRequest,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        return AdminService(db).change_role(user_id, payload.role.value, actor)
    except (NotFoundError, ConflictError) as exc:
        _service_error(exc)


@router.patch("/users/{user_id}/status", response_model=schemas.UserResponse)
def change_user_status(
    user_id: int,
    payload: schemas.UserStatusUpdateRequest,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        return AdminService(db).set_active(user_id, payload.is_active, actor)
    except (NotFoundError, ConflictError) as exc:
        _service_error(exc)


@router.get("/reports/summary")
def get_report_summary(
    _: User = Depends(require_admin),
    reports: ReportService = Depends(get_report_service),
):
    return reports.get_summary()
