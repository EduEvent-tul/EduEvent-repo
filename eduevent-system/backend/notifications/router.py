"""HTTP bindings keep framework dependencies out of the UML method signatures."""

import os
from secrets import compare_digest

from fastapi import APIRouter, BackgroundTasks, Body, Depends, HTTPException, Query, Response
from fastapi.security import APIKeyHeader, HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from database import get_db
from identity.contracts import IAuthApi

from .auth_client import IdentityAuthClient
from .repository import NotificationRepository
from .schemas import BigInt, JWT, NotificationType, NotificationView, TriggerRequest
from .service import NotificationService

HttpResponse = Response
_bearer = HTTPBearer(auto_error=False)
_key = APIKeyHeader(name="X-Notification-Key", auto_error=False)
_enrollment = {
    NotificationType.REGISTRATION_CONFIRMED,
    NotificationType.WAITLIST_JOINED,
    NotificationType.WAITLIST_PROMOTED,
}
_events = {
    NotificationType.EVENT_UPDATED,
    NotificationType.EVENT_CANCELLED,
    NotificationType.EVENT_REMINDER,
}


def _owner(identity: IdentityAuthClient | None, token: JWT) -> BigInt:
    auth = identity.verifyToken(token) if identity else None
    if auth is None:
        raise HTTPException(401, "Invalid or expired token", headers={"WWW-Authenticate": "Bearer"})
    if "PARTICIPANT" not in auth.roles:
        raise HTTPException(403, "Participant role required")
    return auth.userId


class NotificationRouter:
    """Authorise the caller before handing any read or publication to the service."""

    def __init__(
        self, service: NotificationService, identity: IdentityAuthClient | None = None,
        caller: str | None = None,
    ):
        self.service = service
        self.identity = identity
        self.caller = caller

    def trigger(self, req: TriggerRequest) -> HttpResponse:
        """Accept a single Enrollment outcome after the registration transaction commits."""
        if self.caller != "Enrollment" or req.type not in _enrollment:
            raise HTTPException(403, "Enrollment notification required")
        if len(req.recipientIds) != 1:
            raise HTTPException(422, "Enrollment must specify one recipient")
        self.service.acceptTrigger(req)
        return Response(status_code=202)

    def triggerBulk(self, req: TriggerRequest) -> HttpResponse:
        """Accept an Events update, cancellation or reminder for the supplied recipients."""
        if self.caller != "Events" or req.type not in _events:
            raise HTTPException(403, "Events notification required")
        self.service.acceptTrigger(req)
        return Response(status_code=202)

    def getHistory(self, token: JWT, unreadOnly: bool) -> list[NotificationView]:
        """Verify the participant and return only their published alerts, optionally unread only."""
        return self.service.getHistory(_owner(self.identity, token), unreadOnly)

    def markRead(self, token: JWT, id: BigInt) -> None:
        """Mark an owned alert as read. Return 404 for an unavailable alert without revealing its owner."""
        userId = _owner(self.identity, token)
        try:
            self.service.markRead(userId, id)
        except LookupError as exc:
            raise HTTPException(404, "Notification not found") from exc


def get_auth_api(db: Session = Depends(get_db)) -> IAuthApi:
    # Never allow Identity's hardcoded development signing key in a shared app.
    if not os.getenv("JWT_SECRET_KEY"):
        raise HTTPException(503, "Identity signing key is not configured")
    from identity.dependencies import get_auth_api as provide_identity
    return provide_identity(db)


def _participant(
    db: Session = Depends(get_db), auth: IAuthApi = Depends(get_auth_api),
) -> NotificationRouter:
    service = NotificationService(NotificationRepository(db))
    return NotificationRouter(service, identity=IdentityAuthClient(auth))


def _publisher(
    background: BackgroundTasks, key: str | None = Depends(_key), db: Session = Depends(get_db),
) -> NotificationRouter:
    enrollment = os.getenv("NOTIFICATIONS_ENROLLMENT_KEY")
    events = os.getenv("NOTIFICATIONS_EVENTS_KEY")
    if (enrollment and enrollment == events) or any(
        secret and not secret.isascii() for secret in (enrollment, events)
    ):
        raise HTTPException(503, "Configure distinct ASCII notification keys")
    if not key or not key.isascii():
        raise HTTPException(401, "Module key required")
    if enrollment and compare_digest(key, enrollment):
        caller = "Enrollment"
    elif events and compare_digest(key, events):
        caller = "Events"
    else:
        raise HTTPException(401, "Invalid module key")
    return NotificationRouter(NotificationService(NotificationRepository(db), background), caller=caller)


def _token(credentials: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> JWT:
    if not credentials:
        raise HTTPException(401, "Bearer token required", headers={"WWW-Authenticate": "Bearer"})
    return credentials.credentials


router = APIRouter()

_module_responses = {
    202: {"description": "Accepted for background publication. The response has no body."},
    401: {"description": "Missing or invalid X-Notification-Key."},
    403: {"description": "The caller cannot use this operation or notification type."},
    422: {"description": "Invalid recipient list, message, event ID or reminder schedule."},
    503: {"description": "The module keys are ambiguous or incorrectly configured."},
}
_participant_responses = {
    401: {"description": "Missing, invalid or expired Bearer token, or an inactive account."},
    403: {"description": "The verified account does not have the PARTICIPANT role."},
    503: {"description": "Identity signing key is not configured."},
}
_registration = {
    "recipientIds": [1], "eventId": 3, "type": "REGISTRATION_CONFIRMED",
    "title": "Lecture registration confirmed", "message": "Your seat in Hall A is reserved.",
}
_change = {
    "recipientIds": [1], "eventId": 3, "type": "EVENT_UPDATED",
    "title": "New meeting time", "message": "The meeting will now start at 14:15 in Room 204.",
}


@router.get("/test", summary="Check that the Notifications router is available")
def test_notifications():
    """Sprint 0 connectivity check. Does not access the database or require a token."""
    return {"msg": "Notifications Team is ready!"}


@router.post("/trigger", operation_id="trigger", status_code=202, response_class=Response,
             summary="Accept an Enrollment notification", responses=_module_responses)
def _trigger(
    req: TriggerRequest = Body(openapi_examples={"registration": {"value": _registration}}),
    api: NotificationRouter = Depends(_publisher),
):
    """Enrollment sends one recipient after a confirmed registration, waitlist entry or promotion.

    Set X-Notification-Key to the Enrollment service key. Use REGISTRATION_CONFIRMED,
    WAITLIST_JOINED or WAITLIST_PROMOTED. A 202 response acknowledges acceptance only.
    """
    return api.trigger(req)


@router.post("/triggerBulk", operation_id="triggerBulk", status_code=202, response_class=Response,
             summary="Accept an Events broadcast or reminder", responses=_module_responses)
def _trigger_bulk(
    req: TriggerRequest = Body(openapi_examples={
        "update": {"value": _change},
        "reminder": {"value": {
            "recipientIds": [1], "eventId": 3, "type": "EVENT_REMINDER",
            "title": "Robotics seminar", "message": "Bring your student ID.",
            "parameters": {"startsAt": "2099-05-07T09:30:00Z", "sendAt": "2099-05-07T08:30:00Z"},
        }},
    }),
    api: NotificationRouter = Depends(_publisher),
):
    """Events supplies eligible recipients and its X-Notification-Key.

    Use EVENT_UPDATED, EVENT_CANCELLED or EVENT_REMINDER. Repeated IDs within a request
    produce one alert. A scheduled reminder appears at sendAt, before startsAt.
    Omit both times for immediate publication by an upstream scheduler.
    """
    return api.triggerBulk(req)


@router.get("/history", operation_id="getHistory", response_model=list[NotificationView],
            summary="List the participant's published notifications",
            responses={**_participant_responses, 200: {
                "description": "Newest first. No matches return an empty array.",
                "content": {"application/json": {"examples": {
                    "unread": {"value": [{"id": 12, "message": "New meeting time\nRoom 204 at 14:15.",
                                          "isRead": False, "createdAt": "2026-10-12T13:00:00Z"}]},
                    "empty": {"value": []},
                }}},
            }})
def _history(response: Response, unreadOnly: bool = Query(False, description="Exclude read alerts."),
             token: JWT = Depends(_token),
             api: NotificationRouter = Depends(_participant)):
    """Identity verifies the Bearer token. The verified user ID scopes the query.

    Retrieving history never marks an alert as read. Future reminders remain hidden.
    """
    response.headers["Cache-Control"] = "private, no-store"
    return api.getHistory(token, unreadOnly)


@router.patch("/{id}/read", operation_id="markRead", status_code=204, response_class=Response,
              summary="Mark an owned notification as read",
              responses={**_participant_responses,
                         204: {"description": "Read, including a repeat request. No response body."},
                         404: {"description": "Missing, unpublished or owned by another participant."}})
def _mark_read(id: BigInt, token: JWT = Depends(_token), api: NotificationRouter = Depends(_participant)):
    """Use a notification ID from the signed-in participant's history. No request body is needed."""
    api.markRead(token, id)
    return Response(status_code=204)
