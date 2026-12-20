"""The owner and publication constraints apply to reads and read receipts alike."""

from datetime import datetime, timezone

from sqlalchemy import insert, select, update
from sqlalchemy.orm import Session

from .models import Notification
from .schemas import BigInt


def _visible(userId: BigInt):
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    return select(Notification).where(
        Notification.userId == userId, Notification.createdAt <= now
    )


def _insert_batch(db: Session, rows: list[Notification]) -> list[BigInt]:
    # Core writes use the physical FK without importing Identity's private ORM.
    table = Notification.__table__
    values = []
    for row in rows:
        record = {"user_id": row.userId, "message": row.message}
        if row.createdAt is not None:
            record["created_at"] = row.createdAt
        if row.isRead is not None:
            record["is_read"] = row.isRead
        values.append(record)
    return list(db.scalars(insert(table).returning(table.c.id), values))


class NotificationRepository:
    """Read and write notification rows in the SQLAlchemy session supplied by the service."""

    def __init__(self, db: Session):
        self.db = db

    def insert(self, n: Notification) -> BigInt:
        """Insert one row and return its generated ID. The caller owns the transaction."""
        n.id, = _insert_batch(self.db, [n])
        return n.id

    def saveState(self, n: Notification) -> None:
        """Persist only the read flag for the row matching both n.id and n.userId."""
        # A concurrent PATCH can only move the same owned row to read.
        table = Notification.__table__
        self.db.execute(
            update(table)
            .where(table.c.id == n.id, table.c.user_id == n.userId)
            .values(is_read=n.isRead)
        )

    def findVisible(self, userId: BigInt, unreadOnly: bool) -> list[Notification]:
        """List the user's published alerts, newest first. Optionally omit read items."""
        query = _visible(userId)
        if unreadOnly:
            query = query.where(Notification.isRead.is_(False))
        query = query.order_by(Notification.createdAt.desc(), Notification.id.desc())
        return list(self.db.scalars(query))

    def findVisibleOwned(self, userId: BigInt, id: BigInt) -> Notification | None:
        """Return one detached alert, or None if absent, unpublished or owned by someone else."""
        n = self.db.scalar(_visible(userId).where(Notification.id == id))
        if n is not None:
            # saveState performs an explicit, owner-scoped UPDATE.
            self.db.expunge(n)
        return n
