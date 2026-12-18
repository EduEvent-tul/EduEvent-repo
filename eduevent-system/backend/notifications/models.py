from sqlalchemy import BigInteger, Boolean, Column, DateTime, ForeignKey, Text, false, func

from database import Base


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(BigInteger, primary_key=True)
    userId = Column("user_id", BigInteger, ForeignKey("users.id"), nullable=False)
    message = Column(Text, nullable=False)
    isRead = Column("is_read", Boolean, nullable=False, server_default=false())
    createdAt = Column(
        "created_at", DateTime, nullable=False, server_default=func.current_timestamp()
    )

    def markAsRead(self) -> None:
        self.isRead = True
