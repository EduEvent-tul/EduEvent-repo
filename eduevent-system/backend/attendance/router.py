from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from attendance.models import Attendance
from attendance.schemas import (AttendanceConfirm, AttendanceResponse, AttendanceConfirmResponse)
from events.models import Event
from enrollment.models import Registration, RegistrationStatus
from enrollment.router import get_confirmed_attendees_data
from identity.models import User
from identity.dependencies import get_current_user


router = APIRouter()


def get_event_for_organizer(db: Session, event_id: int, current_user):
    """Check that the event exists and belongs to the current organizer."""

    event = db.query(Event).filter(Event.id == event_id).first()

    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.organizer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    return event


def get_confirmed_registrations(db: Session, event_id: int):
    """
    Get confirmed attendees using the existing Enrollment function,
    then retrieve their registration records.
    """

    attendees = get_confirmed_attendees_data(db, event_id)

    # The Enrollment function provides the confirmed attendee list.
    # We retrieve the corresponding Registration records here.
    registrations = (
        db.query(Registration)
        .filter(
            Registration.event_id == event_id,
            Registration.status == RegistrationStatus.CONFIRMED.value
        )
        .all()
    )

    # Try to restrict the result to IDs returned by Enrollment.
    # Supports dictionaries and ORM objects.
    if attendees is not None:
        attendee_ids = set()

        for attendee in attendees:
            if isinstance(attendee, dict):
                registration_id = attendee.get("registration_id")
                user_id = attendee.get("user_id")
                attendee_id = attendee.get("id")
            else:
                registration_id = getattr(attendee, "registration_id", None)
                user_id = getattr(attendee, "user_id", None)
                attendee_id = getattr(attendee, "id", None)

            if registration_id is not None:
                attendee_ids.add(("registration", registration_id))
            elif user_id is not None:
                attendee_ids.add(("user", user_id))
            elif attendee_id is not None:
                attendee_ids.add(("registration", attendee_id))

        if attendee_ids:
            registrations = [
                registration for registration in registrations
                if (
                    ("registration", registration.id) in attendee_ids
                    or ("user", registration.user_id) in attendee_ids
                )
            ]

    return registrations


@router.get("/{event_id}", response_model=list[AttendanceResponse])
def get_event_attendance(
    event_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    get_event_for_organizer(db, event_id, current_user)

    registrations = get_confirmed_registrations(db, event_id)

    result = []

    for registration in registrations:
        user = db.query(User).filter(
            User.id == registration.user_id
        ).first()

        if user is None:
            continue

        attendance = db.query(Attendance).filter(
            Attendance.registration_id == registration.id
        ).first()

        result.append(
            AttendanceResponse(
                registration_id=registration.id,
                first_name=user.first_name,
                last_name=user.last_name,
                email=user.email,
                is_present=attendance.is_present if attendance else False,
                confirmed_at=attendance.confirmed_at if attendance else None
            )
        )

    return result


@router.post(
    "/{event_id}/confirm",
    response_model=AttendanceConfirmResponse
)
def confirm_attendance(
    event_id: int,
    data: AttendanceConfirm,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    get_event_for_organizer(db, event_id, current_user)

    registrations = get_confirmed_registrations(db, event_id)

    registration = next(
        (
            item for item in registrations
            if item.id == data.registration_id
        ),
        None
    )

    if registration is None:
        raise HTTPException(
            status_code=404,
            detail="Confirmed registration not found for this event"
        )

    attendance = db.query(Attendance).filter(
        Attendance.registration_id == registration.id
    ).first()

    now = datetime.now(timezone.utc)

    if attendance is None:
        attendance = Attendance(
            registration_id=registration.id,
            is_present=True,
            confirmed_at=now
        )
        db.add(attendance)
    else:
        attendance.is_present = True
        attendance.confirmed_at = now

    try:
        db.commit()
        db.refresh(attendance)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not confirm attendance"
        )

    return AttendanceConfirmResponse(
        message="Attendance confirmed successfully",
        registration_id=attendance.registration_id,
        is_present=attendance.is_present,
        confirmed_at=attendance.confirmed_at
    )