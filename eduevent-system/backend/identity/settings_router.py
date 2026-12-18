"""Administrator-only system settings endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from database import get_db
from . import schemas
from .dependencies import require_admin
from .models import User
from .services import ConflictError, NotFoundError, SettingService

router = APIRouter(prefix="/admin/settings", tags=["System Settings"])


@router.get("", response_model=list[schemas.SettingResponse])
def get_all_settings(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return SettingService(db).get_all_settings()


@router.post("", response_model=schemas.SettingResponse, status_code=status.HTTP_201_CREATED)
def create_setting(
    payload: schemas.SettingCreate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        return SettingService(db).create_setting(payload.key, payload.value)
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))


@router.patch("/{key}", response_model=schemas.SettingResponse)
def update_setting(
    key: str,
    payload: schemas.SettingUpdate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        return SettingService(db).update_setting(key, payload.value)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.delete("/{key}", status_code=status.HTTP_204_NO_CONTENT)
def delete_setting(
    key: str,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        SettingService(db).delete_setting(key)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
