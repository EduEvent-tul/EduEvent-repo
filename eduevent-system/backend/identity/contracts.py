"""Public contracts of the Identity & Administration component.

Other modules must depend ONLY on this file (and on the providers in
``identity.dependencies``), never on ``identity.services`` / ``identity.models``.
This file intentionally has no dependency on SQLAlchemy, FastAPI or the database.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any


class AuthenticationError(Exception):
    """Raised when a token is missing, malformed, expired or belongs to an inactive/unknown user."""


@dataclass(frozen=True)
class UserContext:
    """Minimal, ORM-independent description of the authenticated user."""

    user_id: int
    role: str
    is_active: bool


@dataclass(frozen=True)
class CategoryDto:
    """ORM-independent representation of an event category."""

    id: int
    name: str


class IAuthApi(ABC):
    """Authentication API exposed by Identity to other modules."""

    @abstractmethod
    def get_current_user(self, token: str) -> UserContext:
        """Validate a JWT access token and return the user context.

        Raises:
            AuthenticationError: the token is invalid/expired or the user is unknown/deactivated.
        """


class ICategoriesApi(ABC):
    """Event category dictionary API exposed by Identity to other modules."""

    @abstractmethod
    def get_categories(self) -> list[CategoryDto]:
        """Return all categories ordered by name."""


class IReportingMetricsApi(ABC):
    """Reporting metrics contract that domain modules (Events, Enrollment, Attendance) implement.

    Identity's ReportService calls it to build aggregated reports, so it never touches
    the domain tables or makes HTTP calls to itself.
    """

    @abstractmethod
    def get_statistics(self) -> dict[str, Any]:
        """Return AGGREGATE values only (counts, rates, per-category/organizer/participant stats).

        Keys understood by the report (each module returns the ones it owns):
          events:     event_count, category_popularity, organizer_activity
          enrollment: registration_count, participant_activity
          attendance: attendance_count, attendance_rate
        """
