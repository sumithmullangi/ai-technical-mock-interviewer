"""Exercise the real account and history routes against a disposable in-memory database."""
from datetime import datetime, timezone
from secrets import token_urlsafe
from types import SimpleNamespace
from unittest.mock import AsyncMock

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models.interview import CandidateAnswerModel, InterviewReportModel, InterviewSessionModel


def test_dashboard_history(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)

    async def database():
        with Session(engine, expire_on_commit=False) as db:
            # Only adapt the async interface. Execute the real ORM queries.
            adapter = SimpleNamespace(add=db.add)
            for method in ("execute", "commit", "rollback", "refresh"):
                setattr(adapter, method, AsyncMock(side_effect=getattr(db, method)))
            yield adapter

    monkeypatch.setitem(app.dependency_overrides, get_db, database)
    client = TestClient(app, base_url="https://testserver")
    history = "/api/v1/interviews/history"
    assert client.get(history).status_code == 401
    password = token_urlsafe(20) + "aA7!"
    result = client.post("/api/v1/auth/signup", json={
        "email": "candidate@example.com", "full_name": "Test Candidate",
        "password": password, "confirm_password": password,
    })
    assert result.is_success
    user = client.get("/api/v1/auth/me").json()
    assert user["full_name"] == "Test Candidate"
    assert client.get(history).json() == []

    def day(n):
        return datetime(2026, 1, n, 15, 0, tzinfo=timezone.utc)

    with Session(engine) as db:
        for i, status in enumerate(("configured", "completed", "in_progress"), 1):
            db.add(InterviewSessionModel(id=str(i), user_id=user["id"], status=status, role="Engineer",
                                         created_at=day(i), question_count=5))
        db.add(InterviewSessionModel(id="guest", role="Other role"))
        db.add(InterviewReportModel(session_id="2", overall_score=0, summary_narrative="Reviewed"))
        for sid, number, date in [("2", 1, 3), ("2", 1, 2), ("3", 1, 3), ("3", 2, 4)]:
            db.add(CandidateAnswerModel(session_id=sid, question_number=number,
                                       answer_text="Private response", submitted_at=day(date)))
        db.commit()
    result = client.get(history)
    assert result.status_code == 200
    rows = result.json()
    assert [row["session_id"] for row in rows] == ["3", "2", "1"]
    assert [row["score"] for row in rows] == [None, 0, None]
    assert [len(row["primary_answer_times"]) for row in rows] == [2, 1, 0]
    assert rows[1]["primary_answer_times"][0].startswith("2026-01-02")
    assert "Private response" not in result.text
    assert "summary_narrative" not in result.text
    client.close()
    engine.dispose()
