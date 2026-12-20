from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from database import get_db
from identity.contracts import ICategoriesApi
from identity.dependencies import get_categories_api, get_current_user
from identity.models import User
from . import models, schemas

router = APIRouter()

def check_permissions(user_role: str, organizer_id: int | None = None, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> User:
    role = (user_role if user_role is not None else current_user.role or "").upper()
    if role != "ORGANIZER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only organizers may modify events",
        )
    if organizer_id is not None and int(current_user.id) != int(organizer_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the event organizer may modify this event",
        )
    return current_user


@router.get("/", response_model=list[schemas.EventResponse])
def list_events(status_filter: str = Query(default=None, alias="status"), organizer_id: int = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(models.Event)
    if status_filter:
        query = query.filter(models.Event.status == status_filter)
    if organizer_id is not None:
        query = query.filter(models.Event.organizer_id == organizer_id)
    return query.order_by(models.Event.start_time.asc()).all()


@router.get("/categories", response_model=list[schemas.CategoryResponse])
def list_categories(categories_api: ICategoriesApi = Depends(get_categories_api)):
    return categories_api.get_categories()


@router.post("/", response_model=schemas.EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(event: schemas.EventCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    check_permissions(current_user.role, db=db, current_user=current_user)
    payload = event.model_dump()
    payload["organizer_id"] = current_user.id
    new_event = models.Event(**payload, status="draft")
    db.add(new_event)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Invalid category_id")
    db.refresh(new_event)
    return new_event


@router.get("/{event_id}", response_model=schemas.EventResponse)
def get_event(event_id: int, db: Session = Depends(get_db)):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@router.put("/{event_id}", response_model=schemas.EventResponse)
def edit_event(event_id: int, event: schemas.EventUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing_event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if existing_event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    check_permissions(current_user.role, existing_event.organizer_id, db, current_user)

    if existing_event.status == "archived":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Archived events cannot be edited",
        )

    for field, value in event.model_dump(exclude_unset=True).items():
        if field in {"id", "organizer_id", "status"}:
            continue
        setattr(existing_event, field, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Invalid category_id")
    db.refresh(existing_event)
    return existing_event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(event_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    check_permissions(current_user.role, event.organizer_id, db, current_user)

    db.delete(event)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event cannot be deleted because it is referenced by other records",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{event_id}/publish", response_model=schemas.EventResponse)
def publish_event(event_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    check_permissions(current_user.role, event.organizer_id, db, current_user)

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
def archive_event(event_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    check_permissions(current_user.role, event.organizer_id, db, current_user)

    if event.status != "published":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only published events can be archived",
        )
    event.status = "archived"
    db.commit()
    db.refresh(event)
    return event