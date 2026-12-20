from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from database import get_db, SessionLocal
from notifications.service import NotificationService
from notifications.repository import NotificationRepository
from notifications.schemas import TriggerRequest, NotificationType

from database import get_db
from . import models, schemas

try:
    from events.models import Event
except ImportError:
    Event = None

router = APIRouter()


def _get_event_or_404(db: Session, event_id: int):
    if Event is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Events module is not available",
        )
    event = db.query(Event).filter(Event.id == event_id).first()
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )
    return event


def _notify_registration_confirmation(participant_id: int, event_id: int) -> None:
    try:
        with SessionLocal() as db:
            repository = NotificationRepository(db)
            service = NotificationService(repository)

            request = TriggerRequest(
                recipientIds=[participant_id],
                eventId=event_id,
                type=NotificationType.REGISTRATION_CONFIRMED,
                title="Registration confirmed",
                message=f"Your registration for event #{event_id} has been confirmed.",
            )

            service.publish(request)

    except Exception:
        import logging

        logging.getLogger(__name__).exception(
            "Failed to send registration confirmation for user=%s, event=%s",
            participant_id,
            event_id,
        )


def get_seat_availability_data(db: Session, event_id: int) -> schemas.SeatAvailabilityResponse:
    event = _get_event_or_404(db, event_id)
    confirmed_count = (
        db.query(models.Registration)
        .filter(
            models.Registration.event_id == event_id,
            models.Registration.status == models.RegistrationStatus.CONFIRMED.value,
        )
        .count()
    )
    capacity = int(event.max_capacity)
    return schemas.SeatAvailabilityResponse(
        event_id=event_id,
        max_capacity=capacity,
        confirmed_count=confirmed_count,
        available_seats=max(capacity - confirmed_count, 0),
    )


def get_confirmed_attendees_data(db: Session, event_id: int) -> list[schemas.ParticipantItem]:
    confirmed = (
        db.query(models.Registration)
        .filter(
            models.Registration.event_id == event_id,
            models.Registration.status == models.RegistrationStatus.CONFIRMED.value,
        )
        .all()
    )
    return [
        schemas.ParticipantItem(
            registration_id=item.id,
            user_id=item.user_id,
            status=item.get_status(),
            registered_at=item.registered_at,
        )
        for item in confirmed
    ]


@router.get("/test")
def test_enrollment():
    return {"msg": "Enrollment Team is ready!"}


@router.post(
    "/enroll/{event_id}",
    response_model=schemas.EnrollmentResponse,
    status_code=status.HTTP_201_CREATED,
)
def enroll_participant(
    event_id: int,
    user_id: int = Query(..., description="Docelowo z get_current_user (identity)"),
    db: Session = Depends(get_db),
):
    event = _get_event_or_404(db, event_id)
    if str(event.status).lower() not in {"published", "draft", "active"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Event is not active",
        )

    existing = (
        db.query(models.Registration)
        .filter(
            models.Registration.event_id == event_id,
            models.Registration.user_id == user_id,
        )
        .first()
    )
    if existing is not None and existing.get_status() != models.RegistrationStatus.CANCELLED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Participant is already registered for this event",
        )

    availability = get_seat_availability_data(db, event_id)
    if availability.available_seats <= 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No seats available for this event",
        )

    if existing is not None:
        existing.update_status(models.RegistrationStatus.CONFIRMED.value)
        existing.registered_at = datetime.now(timezone.utc).replace(tzinfo=None)
        db.commit()
        db.refresh(existing)
        registration = existing
    else:
        registration = models.Registration(
            user_id=user_id,
            event_id=event_id,
            status=models.RegistrationStatus.CONFIRMED.value,
        )
        db.add(registration)
        db.commit()
        db.refresh(registration)

    _notify_registration_confirmation(user_id, event_id)
    return registration


@router.delete("/enroll/{event_id}", response_model=schemas.EnrollmentResponse)
def cancel_enrollment(
    event_id: int,
    user_id: int = Query(..., description="Docelowo z get_current_user (identity)"),
    db: Session = Depends(get_db),
):
    registration = (
        db.query(models.Registration)
        .filter(
            models.Registration.event_id == event_id,
            models.Registration.user_id == user_id,
        )
        .first()
    )
    if registration is None or registration.get_status() == models.RegistrationStatus.CANCELLED.value:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active registration not found",
        )

    registration.update_status(models.RegistrationStatus.CANCELLED.value)
    db.commit()
    db.refresh(registration)
    return registration


@router.get("/my-enrollments", response_model=list[schemas.EnrollmentResponse])
def get_my_enrollments(
    user_id: int = Query(..., description="Docelowo z get_current_user (identity)"),
    db: Session = Depends(get_db),
):
    return (
        db.query(models.Registration)
        .filter(models.Registration.user_id == user_id)
        .order_by(models.Registration.registered_at.desc())
        .all()
    )


@router.get("/seat-availability/{event_id}", response_model=schemas.SeatAvailabilityResponse)
def get_seat_availability(event_id: int, db: Session = Depends(get_db)):
    return get_seat_availability_data(db, event_id)


@router.get("/participants/{event_id}", response_model=list[schemas.ParticipantItem])
def get_confirmed_attendees(event_id: int, db: Session = Depends(get_db)):
    return get_confirmed_attendees_data(db, event_id)