from datetime import datetime
from pydantic import BaseModel, ConfigDict


class AttendanceConfirm(BaseModel):
    registration_id: int


class AttendanceResponse(BaseModel):
    registration_id: int
    first_name: str
    last_name: str
    email: str
    is_present: bool
    confirmed_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class AttendanceConfirmResponse(BaseModel):
    message: str
    registration_id: int
    is_present: bool
    confirmed_at: datetime