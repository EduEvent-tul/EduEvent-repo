from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class SearchCriteria(BaseModel):
    eventName: Optional[str] = None
    categoryId: Optional[int] = None

class EventCatalog(BaseModel):
    id: int
    title: str
    category_id: int
    category_name: Optional[str] = None
    start_time: datetime
    end_time: datetime
    location: str
    max_capacity: int
    enrolled_count: int
    available_seats: int
    status: str

    model_config = ConfigDict(from_attributes=True)