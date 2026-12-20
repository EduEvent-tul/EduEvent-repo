"""Wire types from the Notifications class diagram."""

from datetime import datetime, timezone
from enum import Enum
from typing import Annotated, Self

from pydantic import (
    BaseModel, ConfigDict, Field, JsonValue, StringConstraints, field_validator, model_validator,
)

BigInt = Annotated[int, Field(gt=0, le=2**63 - 1)]
JWT = str
JSONObject = dict[str, JsonValue]
_Id = Annotated[BigInt, Field(strict=True)]
_Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, pattern=r"^[^\x00]+$")]


class NotificationType(str, Enum):
    """Three Enrollment outcomes followed by three Events broadcasts."""

    REGISTRATION_CONFIRMED = "REGISTRATION_CONFIRMED"
    WAITLIST_JOINED = "WAITLIST_JOINED"
    WAITLIST_PROMOTED = "WAITLIST_PROMOTED"
    EVENT_UPDATED = "EVENT_UPDATED"
    EVENT_CANCELLED = "EVENT_CANCELLED"
    EVENT_REMINDER = "EVENT_REMINDER"


def _utc(value: JsonValue) -> datetime:
    if not isinstance(value, str):
        raise ValueError("A reminder time must be an ISO 8601 string with a time zone")
    try:
        instant = datetime.fromisoformat(value)
        if instant.tzinfo is None:
            raise ValueError
        return instant.astimezone(timezone.utc)
    except (ValueError, OverflowError) as exc:
        raise ValueError("Invalid ISO 8601 reminder time or missing time zone") from exc


class TriggerRequest(BaseModel):
    """A trusted caller supplies the eligible recipients and notification content."""

    model_config = ConfigDict(extra="forbid")

    recipientIds: list[_Id] = Field(min_length=1, description="One user ID for Enrollment, one or more for Events.")
    eventId: _Id = Field(description="Positive ID of the event that caused this alert.")
    type: NotificationType = Field(description="The caller must be authorised for this type.")
    title: _Text = Field(description="First line of the saved text.")
    message: _Text = Field(description="Body displayed under the title.")
    parameters: JSONObject | None = Field(
        default=None,
        description="For scheduled reminders, use startsAt and optional sendAt with ISO 8601 offsets. "
                    "The default is 24 hours before the start, or immediately if closer.",
    )

    @model_validator(mode="after")
    def _validate_reminder(self) -> Self:
        params = self.parameters or {}
        if self.type == NotificationType.EVENT_REMINDER:
            if "sendAt" in params and "startsAt" not in params:
                raise ValueError("Scheduled reminders require startsAt")
            if "startsAt" in params:
                start = _utc(params["startsAt"])
                if start <= datetime.now(timezone.utc):
                    raise ValueError("The event has already started")
                if "sendAt" in params and _utc(params["sendAt"]) >= start:
                    raise ValueError("sendAt must precede startsAt")
        return self


class NotificationView(BaseModel):
    """Public item in the participant's feed. The verified owner stays server-side."""

    model_config = ConfigDict(from_attributes=True)

    id: BigInt = Field(description="Notification ID used by markRead.")
    message: str = Field(description="Title and body separated by a newline.")
    isRead: bool = Field(description="True once the participant marks this alert as read.")
    createdAt: datetime = Field(description="UTC publication timestamp.")

    @field_validator("createdAt")
    @classmethod
    def _as_utc(cls, value: datetime) -> datetime:
        # PostgreSQL stores the publication timestamp without a time zone.
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)


class AuthContext(BaseModel):
    """The user ID and roles verified by Identity, independent of the request body."""

    userId: BigInt
    roles: list[str]
