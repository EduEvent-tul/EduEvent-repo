from abc import ABC, abstractmethod
from typing import List, Optional

from fastapi import APIRouter, Query
from sqlalchemy import func
from sqlalchemy.orm import Session
from database import SessionLocal
from events.models import Event, EventCategory
from .schemas import EventCatalog, SearchCriteria
router = APIRouter()
from events.models import Event, EventCategory
from enrollment.models import Registration
class IEventCore(ABC):
    @abstractmethod
    def fetchEvents(self) -> List[dict]:
        pass

class IEnrollmentEngine(ABC):
    @abstractmethod
    def hasAvailableSeats(self, eventID: int) -> bool:
        pass
class IIdentityAdmin(ABC):
    @abstractmethod
    def fetchCategories(self) -> List[dict]:
        pass

#STUB FUNCKCJE UDAJĄ POŁĄCZENIE 
'''class IdentityAdminStub(IIdentityAdmin):
    def fetchCategories(self) -> List[dict]:
        
        return [
            {"id": 1, "name": "Wykład"},
            {"id": 2, "name": "Warsztaty"},
        ]'''
'''class EventCoreStub(IEventCore):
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

'''
class IdentityAdmin(IIdentityAdmin):

    def fetchCategories(self) -> List[dict]:
        db = SessionLocal()

        try:
            categories = db.query(EventCategory).all()

            return [
                {
                    "id": category.id,
                    "name": category.name
                }
                for category in categories
            ]

        finally:
            db.close()

class EventCore(IEventCore):

    def fetchEvents(self) -> List[dict]:
        db: Session = SessionLocal()

        try:
            events = (
                db.query(Event)
                .filter(Event.status == "published")
                .all()
            )

            return [
                {
                    "id": event.id,
                    "title": event.title,
                    "start_time": event.start_time,
                    "end_time": event.end_time,
                    "location": event.location,
                    "max_capacity": event.max_capacity,
                    "status": event.status,
                    "category_id": event.category_id,
                    "organizer_id": event.organizer_id
                }
                for event in events
            ]

        finally:
            db.close()

"""class EnrollmentEngineStub(IEnrollmentEngine):

    def hasAvailableSeats(self, eventID: int) -> bool:
        return True

    def getEnrolledCount(self, eventID: int) -> int:
        return 0"""
class EnrollmentEngine(IEnrollmentEngine):

    def getEnrolledCount(self, eventID: int) -> int:
        db = SessionLocal()

        try:
            count = (
                db.query(Registration)
                .filter(
                    Registration.event_id == eventID,
                    func.lower(Registration.status) == "confirmed"
                )
                .count()
            )

            return count

        finally:
            db.close()

    def hasAvailableSeats(self, eventID: int) -> bool:
        db = SessionLocal()

        try:
            event = db.query(Event).filter(Event.id == eventID).first()

            if event is None:
                return False

            enrolled_count = (
                db.query(Registration)
                .filter(
                    Registration.event_id == eventID,
                    func.lower(Registration.status) == "confirmed"
                )
                .count()
            )

            return enrolled_count < event.max_capacity

        finally:
            db.close()
## koniec STUB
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

            if criteria.categoryId is not None:
                if event["category_id"] != criteria.categoryId:
                    continue

            filtered.append(event)

        return filtered



class DiscoveryDisplay:
    def __init__(
        self,
        event_search: EventSearch,
        enrollment_engine: IEnrollmentEngine,
        identity_admin: IIdentityAdmin
    ):
        self.event_search = event_search
        self.enrollment_engine = enrollment_engine
        self.identity_admin = identity_admin

    def searchEvents(self, criteria: SearchCriteria) -> List[EventCatalog]:
        events = self.event_search.getFilteredEvents(criteria)
        categories = self.identity_admin.fetchCategories()

        category_map = {
            category["id"]: category["name"]
            for category in categories
        }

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
                    category_name=category_map.get(event["category_id"]),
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

identity_admin = IdentityAdmin()
event_core = EventCore()
enrollment_engine = EnrollmentEngine()

event_search = EventSearch(event_core, enrollment_engine)

discovery_display = DiscoveryDisplay(
    event_search,
    enrollment_engine,
    identity_admin
)



@router.get("/categories")
def get_categories():
    return identity_admin.fetchCategories()

@router.get("/catalog", response_model=List[EventCatalog])
def get_catalog(
    eventName: Optional[str] = Query(default=None),
    categoryId: Optional[int] = Query(default=None),
):
    criteria = SearchCriteria(
        eventName=eventName,
        categoryId=categoryId
    )
    return discovery_display.searchEvents(criteria)