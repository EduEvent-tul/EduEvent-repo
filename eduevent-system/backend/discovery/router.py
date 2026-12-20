from abc import ABC, abstractmethod
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Query

from .schemas import EventCatalog, SearchCriteria

router = APIRouter()

class IEventCore(ABC):
    @abstractmethod
    def fetchEvents(self) -> List[dict]:
        pass

class IEnrollmentEngine(ABC):
    @abstractmethod
    def hasAvailableSeats(self, eventID: int) -> bool:
        pass

class EventCoreStub(IEventCore):
    def fetchEvents(self) -> List[dict]:
        """
        stub
        """
        return [
            {
                "id": 1,
                "title": "Event_1",
                "category_id": 1,
                "category_name": "...",
                "start_time": datetime(2026, 12, 22, 18, 30),
                "end_time": datetime(2026, 12, 22, 20, 0),
                "location": "B9",
                "max_capacity": 50,
                "status": "published",
            },
            {
                "id": 2,
                "title": "Event_2",
                "category_id": 2,
                "category_name": "..",
                "start_time": datetime(2026, 12, 23, 10, 0),
                "end_time": datetime(2026, 12, 23, 12, 0),
                "location": "B14",
                "max_capacity": 20,
                "status": "published",
            },
        ]


class EnrollmentEngineStub(IEnrollmentEngine):

    def hasAvailableSeats(self, eventID: int) -> bool:
        return True

    def getEnrolledCount(self, eventID: int) -> int:
        return 0

class EventSearch:
    def __init__(self, event_core: IEventCore, enrollment_engine: IEnrollmentEngine):
        self.event_core = event_core
        self.enrollment_engine = enrollment_engine

    def getFilteredEvents(self, criteria: SearchCriteria) -> List[dict]:
        events = self.event_core.fetchEvents()
        filtered: List[dict] = []

        for event in events:
            if criteria.eventName and criteria.eventName.lower() not in event["title"].lower():
                continue

            if criteria.category:
                event_category = event.get("category_name") or ""
                if criteria.category.lower() != event_category.lower():
                    continue

            filtered.append(event)

        return filtered

class EnrollmentEngineStub(IEnrollmentEngine):

    def hasAvailableSeats(self, eventID: int) -> bool:
        return True

    def getEnrolledCount(self, eventID: int) -> int:
        return 0

class DiscoveryDisplay:
    def __init__(self, event_search: EventSearch, enrollment_engine: EnrollmentEngineStub):
        self.event_search = event_search
        self.enrollment_engine = enrollment_engine

    def searchEvents(self, criteria: SearchCriteria) -> List[EventCatalog]:
        events = self.event_search.getFilteredEvents(criteria)
        catalog: List[EventCatalog] = []

        for event in events:
            max_capacity = event["max_capacity"]
            enrolled_count = self.enrollment_engine.getEnrolledCount(event["id"])
            available_seats = max(max_capacity - enrolled_count, 0)

            catalog.append(
                EventCatalog(
                    id=event["id"],
                    title=event["title"],
                    category_id=event["category_id"],
                    category_name=event.get("category_name"),
                    start_time=event["start_time"],
                    end_time=event["end_time"],
                    location=event["location"],
                    max_capacity=max_capacity,
                    enrolled_count=enrolled_count,
                    available_seats=available_seats,
                    status=event["status"],
                )
            )

        return catalog


event_core = EventCoreStub()
enrollment_engine = EnrollmentEngineStub()
event_search = EventSearch(event_core, enrollment_engine)
discovery_display = DiscoveryDisplay(event_search, enrollment_engine)


@router.get("/catalog", response_model=List[EventCatalog])
def get_catalog(
    eventName: Optional[str] = Query(default=None, description="Search by name"),
    category: Optional[str] = Query(default=None, description="Filter by category"),
):
    criteria = SearchCriteria(eventName=eventName, category=category)
    return discovery_display.searchEvents(criteria)