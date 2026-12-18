"""Persistence model for a participant's notification feed."""

from sqlalchemy import BigInteger, Boolean, Column, DateTime, ForeignKey, Integer, Text, false, func

from database import Base


class Notification(Base):
    """One alert belonging to users.id. The UTC createdAt value controls publication."""

    __tablename__ = "notifications"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True)
    userId = Column("user_id", BigInteger, ForeignKey("users.id"), nullable=False)
    message = Column(Text, nullable=False)
    isRead = Column("is_read", Boolean, nullable=False, server_default=false())
    createdAt = Column(
        "created_at", DateTime, nullable=False, server_default=func.current_timestamp()
    )

    def markAsRead(self) -> None:
        """Set the local read flag. The service persists it only on the first update."""
        self.isRead = True
