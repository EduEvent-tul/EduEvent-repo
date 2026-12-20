from enum import Enum
from sqlalchemy import Column, BigInteger, String, DateTime
from sqlalchemy.sql import func
from database import Base


class RegistrationStatus(str, Enum):
    CONFIRMED = "CONFIRMED"
    WAITLISTED = "WAITLISTED"
    CANCELLED = "CANCELLED"


class Registration(Base):
    __tablename__ = "registrations"

    id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(BigInteger, nullable=False, index=True)
    event_id = Column(BigInteger, nullable=False, index=True)
    status = Column(String(50), nullable=False, default=RegistrationStatus.CONFIRMED.value)
    registered_at = Column(DateTime, nullable=False, server_default=func.now())

    def get_status(self) -> str:
        return self.status

    def update_status(self, new_status: str) -> None:
        self.status = new_status