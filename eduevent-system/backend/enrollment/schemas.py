from datetime import datetime
from pydantic import BaseModel, ConfigDict


class EnrollmentResponse(BaseModel):
    id: int
    user_id: int
    event_id: int
    status: str
    registered_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SeatAvailabilityResponse(BaseModel):
    event_id: int
    max_capacity: int
    confirmed_count: int
    available_seats: int


class ParticipantItem(BaseModel):
    registration_id: int
    user_id: int
    status: str
    registered_at: datetime

    model_config = ConfigDict(from_attributes=True)