from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from database import get_db
from identity.dependencies import get_current_user
from identity.models import Category, User
from . import models, schemas

router = APIRouter()


def _require_organizer(current_user: User) -> User:
    if (current_user.role or "").upper() != "ORGANIZER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only organizers may modify events",
        )
    return current_user


def _require_event_owner(current_user: User, event: models.Event) -> None:
    _require_organizer(current_user)
    if int(event.organizer_id) != int(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the event organizer may modify this event",
        )


@router.get("/", response_model=list[schemas.EventResponse])
def list_events(
    status_filter: str | None = Query(default=None, alias="status"),
    organizer_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(models.Event)
    if status_filter:
        query = query.filter(models.Event.status == status_filter)
    if organizer_id is not None:
        query = query.filter(models.Event.organizer_id == organizer_id)
    return query.order_by(models.Event.start_time.asc()).all()


@router.get("/categories", response_model=list[schemas.CategoryResponse])
def list_categories(db: Session = Depends(get_db)):
    return db.query(Category).order_by(Category.name.asc()).all()


@router.get("/ping")
def ping():
    return {"message": "Team gotowy!"}


@router.post("/", response_model=schemas.EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    event: schemas.EventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_organizer(current_user)

    payload = event.model_dump()
    payload["organizer_id"] = current_user.id

    new_event = models.Event(**payload, status="draft")
    db.add(new_event)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Invalid category_id or organizer_id")
    db.refresh(new_event)
    return new_event


@router.get("/{event_id}", response_model=schemas.EventResponse)
def get_event(event_id: int, db: Session = Depends(get_db)):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@router.put("/{event_id}", response_model=schemas.EventResponse)
def edit_event(
    event_id: int,
    event: schemas.EventUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing_event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if existing_event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    _require_event_owner(current_user, existing_event)

    if existing_event.status == "archived":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Archived events cannot be edited",
        )

    for field, value in event.model_dump().items():
        setattr(existing_event, field, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Invalid category_id")
    db.refresh(existing_event)
    return existing_event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    _require_event_owner(current_user, event)

    db.delete(event)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event cannot be deleted because it is referenced by other records",
        )


@router.post("/{event_id}/publish", response_model=schemas.EventResponse)
def publish_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    _require_event_owner(current_user, event)

    if event.status != "draft":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only draft events can be published",
        )
    event.status = "published"
    db.commit()
    db.refresh(event)
    return event


@router.post("/{event_id}/archive", response_model=schemas.EventResponse)
def archive_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    _require_event_owner(current_user, event)

    if event.status != "published":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only published events can be archived",
        )
    event.status = "archived"
    db.commit()
    db.refresh(event)
    return event