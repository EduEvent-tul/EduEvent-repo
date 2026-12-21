from sqlalchemy import Column, Boolean, DateTime, ForeignKey, BigInteger
from database import Base


class Attendance(Base):
    __tablename__ = "attendances"
    registration_id = Column(BigInteger, ForeignKey("registrations.id"), primary_key=True)
    is_present = Column(Boolean, nullable=False, default=False)
    confirmed_at = Column(DateTime(timezone=True), nullable=True)
