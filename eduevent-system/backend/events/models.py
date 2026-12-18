from sqlalchemy import BigInteger, Column, DateTime, Integer, String

from database import Base
from identity.models import Category as EventCategory

class Event(Base):
    __tablename__ = "events"

    id = Column(BigInteger, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(String(255), nullable=False)
    start_time = Column(DateTime, nullable=False)
    end_time = Column(DateTime, nullable=False)
    location = Column(String(255), nullable=False)
    max_capacity = Column(Integer, nullable=False)
    status = Column(String(50), nullable=False, default="draft")
    category_id = Column(BigInteger, nullable=False)
    organizer_id = Column(BigInteger, nullable=False)
    