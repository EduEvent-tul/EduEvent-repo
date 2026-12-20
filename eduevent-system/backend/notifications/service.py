"""Publish after acceptance. Use a fresh transaction per bounded batch."""

import logging
from datetime import datetime, timedelta, timezone

from fastapi import BackgroundTasks
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .models import Notification
from .repository import NotificationRepository, _insert_batch
from .schemas import BigInt, NotificationType, NotificationView, TriggerRequest, _utc

_BATCH_SIZE = 100
_log = logging.getLogger(__name__)


def _publish(bind: Engine, req: TriggerRequest) -> None:
    # The request session may already have been closed by FastAPI.
    with Session(bind) as db:
        NotificationService(NotificationRepository(db)).publish(req)


def _publication_time(req: TriggerRequest) -> datetime | None:
    now = datetime.now(timezone.utc)
    params = req.parameters or {}
    if req.type == NotificationType.EVENT_REMINDER and "startsAt" in params:
        start = _utc(params["startsAt"])
        if start <= now:
            return None
        due = _utc(params["sendAt"]) if "sendAt" in params else start - timedelta(days=1)
        now = max(due, now)
    return now.replace(tzinfo=None)


class NotificationService:
    """Coordinate background publication and participant operations with the repository."""

    def __init__(self, repository: NotificationRepository, background: BackgroundTasks | None = None):
        self.repository = repository
        self.background = background

    def acceptTrigger(self, req: TriggerRequest) -> None:
        """Queue a validated request for a separate database session after the response."""
        if self.background is None:
            raise RuntimeError("Acceptance requires a background task queue")
        self.background.add_task(_publish, self.repository.db.get_bind(), req)

    def publish(self, req: TriggerRequest) -> None:
        """Deliver once per distinct ID in this request, committing at most 100 rows per batch."""
        createdAt = _publication_time(req)
        if createdAt is None:
            return
        recipients = list(dict.fromkeys(req.recipientIds))
        # The existing table and NotificationView expose just one text field.
        message = f"{req.title}\n{req.message}"
        db = self.repository.db
        for offset in range(0, len(recipients), _BATCH_SIZE):
            batch = [
                Notification(userId=uid, message=message, createdAt=createdAt)
                for uid in recipients[offset:offset + _BATCH_SIZE]
            ]
            try:
                with db.begin():
                    if len(batch) == 1:
                        self.repository.insert(batch[0])
                    else:
                        _insert_batch(db, batch)
            except IntegrityError:
                # A recipient may have been deleted after acceptance. A failed
                # transaction rolled back the whole batch, so retry individually.
                for n in batch:
                    try:
                        with db.begin():
                            self.repository.insert(n)
                    except IntegrityError:
                        _log.warning("Could not publish %s for event %s to recipient %s",
                                     req.type.value, req.eventId, n.userId)

    def getHistory(self, userId: BigInt, unreadOnly: bool) -> list[NotificationView]:
        """Map visible rows to public views without changing any read flags."""
        rows = self.repository.findVisible(userId, unreadOnly)
        return [NotificationView.model_validate(n) for n in rows]

    def markRead(self, userId: BigInt, id: BigInt) -> None:
        """Save the first read only. Raise LookupError if the owner cannot see this ID."""
        n = self.repository.findVisibleOwned(userId, id)
        if n is None:
            raise LookupError("Notification not found")
        if not n.isRead:
            n.markAsRead()
            self.repository.saveState(n)
            self.repository.db.commit()
