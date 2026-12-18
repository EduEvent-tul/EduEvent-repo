from sqlalchemy import Column, BigInteger, String, DateTime
from sqlalchemy.sql import func
from database import Base


class Registration(Base):
    __tablename__ = "registrations"

    id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(BigInteger, nullable=False, index=True)
    event_id = Column(BigInteger, nullable=False, index=True)
    status = Column(String(50), nullable=False, default="CONFIRMED")
    registered_at = Column(DateTime, nullable=False, server_default=func.now())