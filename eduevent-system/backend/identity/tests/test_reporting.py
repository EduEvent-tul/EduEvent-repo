from identity.contracts import IReportingMetricsApi
from identity.reporting import ReportService


class FakeMetrics(IReportingMetricsApi):
    def __init__(self, data=None, error=None):
        self.data, self.error, self.calls = data, error, 0

    def get_statistics(self):
        self.calls += 1
        if self.error:
            raise self.error
        return self.data


def test_report_marks_missing_sources_partial():
    events = FakeMetrics({
        "event_count": 4,
        "category_popularity": [{"category": "Workshop", "event_count": 2}],
    })
    summary = ReportService({"events": events, "enrollment": None}).get_summary()
    assert events.calls == 1
    assert summary["partial"] is True
    assert summary["sources"] == {"events": "ok", "enrollment": "not_configured", "attendance": "not_configured"}
    assert summary["summary"]["event_count"] == 4
    assert summary["summary"]["category_popularity"][0]["category"] == "Workshop"


def test_report_with_all_sources_is_not_partial_and_normalizes_rate():
    summary = ReportService({
        "events": FakeMetrics({"event_count": 2}),
        "enrollment": FakeMetrics({"registration_count": 10}),
        "attendance": FakeMetrics({"attendance_count": 7, "attendance_rate": 0.7}),
    }).get_summary()
    assert summary["partial"] is False
    assert summary["summary"]["registration_count"] == 10
    assert summary["summary"]["attendance_rate"] == 70.0


def test_failing_or_invalid_source_does_not_break_report():
    summary = ReportService({
        "events": FakeMetrics(error=RuntimeError("boom")),
        "enrollment": FakeMetrics(data=["not", "a", "dict"]),
        "attendance": FakeMetrics({"attendance_count": 3}),
    }).get_summary()
    assert summary["sources"] == {"events": "unavailable", "enrollment": "invalid_response", "attendance": "ok"}
    assert summary["partial"] is True
    assert summary["summary"]["attendance_count"] == 3
    assert summary["summary"]["event_count"] == 0
