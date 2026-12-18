"""Read-only aggregation over the domain modules' IReportingMetricsApi implementations.

This component never queries Events, Enrollment or Attendance tables directly and never
makes HTTP calls (in particular, not to itself). For every module it calls
``IReportingMetricsApi.get_statistics()`` if that module provides an implementation;
modules without one are reported as ``not_configured``.
Each response is expected to contain aggregate values only.
"""

import logging
from collections.abc import Mapping
from datetime import datetime, timezone
from typing import Any

from .contracts import IReportingMetricsApi

logger = logging.getLogger(__name__)

MODULES = ("events", "enrollment", "attendance")


def _number(data: dict[str, Any], *keys: str, default: int | float = 0):
    for key in keys:
        value = data.get(key)
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return value
    return default


def _list(data: dict[str, Any], *keys: str) -> list:
    for key in keys:
        value = data.get(key)
        if isinstance(value, list):
            return value
    return []


class ReportService:
    def __init__(self, metrics_apis: Mapping[str, IReportingMetricsApi | None] | None = None):
        # module name -> its IReportingMetricsApi implementation (None / missing = not implemented yet)
        self.metrics_apis = dict(metrics_apis or {})

    def _fetch(self, module: str) -> tuple[dict[str, Any] | None, str]:
        api = self.metrics_apis.get(module)
        if api is None:
            return None, "not_configured"
        try:
            payload = api.get_statistics()
        except Exception:  # a failing module must not break the whole report
            logger.exception("Reporting metrics API of module '%s' failed", module)
            return None, "unavailable"
        if not isinstance(payload, dict):
            return None, "invalid_response"
        return payload, "ok"

    def get_summary(self) -> dict[str, Any]:
        collected: dict[str, dict[str, Any] | None] = {}
        source_status: dict[str, str] = {}
        for module in MODULES:
            collected[module], source_status[module] = self._fetch(module)

        events = collected["events"] or {}
        enrollment = collected["enrollment"] or {}
        attendance = collected["attendance"] or {}

        attendance_rate = _number(attendance, "attendance_rate", "turnout_rate", default=0)
        # Accept either a percentage (0..100) or a fraction (0..1) from a domain API.
        if 0 < attendance_rate <= 1:
            attendance_rate *= 100

        return {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "partial": any(state != "ok" for state in source_status.values()),
            "sources": source_status,
            "summary": {
                "event_count": _number(events, "event_count", "total_events", "events_count"),
                "registration_count": _number(
                    enrollment, "registration_count", "total_registrations", "enrollment_count"
                ),
                "attendance_count": _number(
                    attendance, "attendance_count", "total_attendance", "present_count"
                ),
                "attendance_rate": round(float(attendance_rate), 2),
                "category_popularity": _list(events, "category_popularity", "popular_categories"),
                "organizer_activity": _list(events, "organizer_activity", "organizer_stats"),
                "participant_activity": _list(
                    enrollment, "participant_activity", "participant_stats", "user_activity"
                ),
            },
        }
