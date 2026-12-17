from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from database import get_db
from . import models, schemas

router = APIRouter()

@router.post("/", response_model=schemas.EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(event: schemas.EventCreate, db: Session = Depends(get_db)):
    current_user_role = None
    check_permissions(current_user_role, event.organizer_id, db)
    new_event = models.Event(**event.model_dump(), status="draft")
    db.add(new_event)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Invalid category_id or organizer_id")
    db.refresh(new_event)
    return new_event

@router.get("/ping")
def ping():
    return {"message": "Team gotowy!"}

@router.get("/{event_id}", response_model=schemas.EventResponse)
def get_event(event_id: int, db: Session = Depends(get_db)):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@router.put("/{event_id}", response_model=schemas.EventResponse)
def edit_event(event_id: int, event: schemas.EventCreate, db: Session = Depends(get_db)):
    current_user_role = None
    existing_event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if existing_event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    check_permissions(current_user_role, existing_event.organizer_id, db)
    if event.organizer_id != existing_event.organizer_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="The event organizer cannot be changed")
    for field, value in event.model_dump().items():
        if field == "organizer_id":
            continue
        setattr(existing_event, field, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Invalid category_id or organizer_id")
    db.refresh(existing_event)
    return existing_event

@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(event_id: int, db: Session = Depends(get_db)):
    current_user_role = None
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    check_permissions(current_user_role, existing_event.organizer_id, db)
    db.delete(event)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Event cannot be deleted because it is referenced by other records")



@router.post("/{event_id}/publish", response_model=schemas.EventResponse)
def publish_event(event_id: int, db: Session = Depends(get_db)):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    current_user_role = None
   check_permissions(current_user_role, existing_event.organizer_id, db)
    if event.status != "draft":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only draft events can be published")
    event.status = "published"
    db.commit()
    db.refresh(event)
    return event


@router.post("/{event_id}/archive", response_model=schemas.EventResponse)
def archive_event(event_id: int, db: Session = Depends(get_db)):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    current_user_role = None
    check_permissions(current_user_role, user_id, event.organizer_id)
    if event.status != "published":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only published events can be archived")
    event.status = "archived"
    db.commit()
    db.refresh(event)
    return event






def check_permissions(user_role: str, organizer_id: int, db: Session = Depends(get_db)):
    current_user_id = None
    if user_role != "organizer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only organizers may modify events")
    if current_user_id is None:
        raise HTTPException(status_code=status.HTTP_501_NOT_IMPLEMENTED, detail="Team 1 current-user ID integration is required")
    if current_user_id != organizer_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the event organizer may modify this event")