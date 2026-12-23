"""Local multi-request contracts. SQLite checks persistence, not PostgreSQL row locks."""
from datetime import datetime, timezone
from unittest.mock import AsyncMock

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.v1.endpoints import interviews
from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models.interview import CandidateAnswerModel
from app.schemas.interview import (
    FollowUpQuestionOutput,
    GeminiEvaluationOutput,
    calculate_weighted_overall_score,
)


class LocalSession:
    """Expose the request handlers' async interface over a test-only in-memory store."""

    def __init__(self, db):
        self.db = db
        self.add = db.add

    async def get(self, *args):
        return self.db.get(*args)

    async def execute(self, statement):
        return self.db.execute(statement)

    async def commit(self):
        self.db.commit()

    async def rollback(self):
        self.db.rollback()

    async def refresh(self, row):
        self.db.refresh(row)


@pytest.fixture
def memory(monkeypatch):
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)

    async def local_db():
        with Session(engine, expire_on_commit=False, autoflush=False) as db:
            yield LocalSession(db)

    monkeypatch.setitem(app.dependency_overrides, get_db, local_db)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def client(memory):
    with TestClient(app, base_url="https://testserver") as test_client:
        yield test_client


AUTH = "/api/v1/auth"
INTERVIEWS = "/api/v1/interviews"


def post(client, path, data=None, expected=200):
    result = client.post(path, json=data or {})
    assert result.status_code == expected, path
    return result.json()


def start(client):
    config = {"role": "Backend Engineer", "primary_language": "Python",
              "difficulty": "Senior", "question_count": 3}
    saved = post(client, INTERVIEWS + "/config", config)
    path = INTERVIEWS + "/" + saved["session_id"]
    assert client.get(path + "/report").status_code == 409
    first = post(client, path + "/start")
    assert first["current_question"]["question_number"] == 1
    return path


def answer(client, path, number, text, expected=200):
    return post(client, path + "/answers", {
        "question_number": number, "answer_text": text,
    }, expected)


def test_profile_interview_history_and_logout(client, monkeypatch):
    credentials = {"email": "qa-candidate@example.com", "password": "Local-Sample-123"}
    registered = post(client, AUTH + "/signup", {
        **credentials, "full_name": "QA Candidate", "confirm_password": credentials["password"],
    }, 201)
    post(client, AUTH + "/logout")
    assert post(client, AUTH + "/login", credentials)["user"]["id"] == registered["user"]["id"]
    profile = {"target_role": "Backend Engineer", "preferences": {"preferred_language": "Python"}}
    assert client.patch(AUTH + "/me", json=profile).status_code == 200
    assert client.get(AUTH + "/me").json()["preferences"] == profile["preferences"]
    assert client.get(INTERVIEWS + "/history").json() == []

    path = start(client)
    first = client.get(path + "/current-question").json()
    answer(client, path, 2, "Not yet the active question", 409)
    post(client, path + "/advance", expected=409)
    saved = answer(client, path, 1, "First draft.")
    updated = answer(client, path, 1, "Handle a retry with an idempotency key.")
    assert saved["answer_id"] == updated["answer_id"]

    scores = dict(correctness=8, technical_depth=6, edge_cases=4, communication=10)
    evaluation = GeminiEvaluationOutput(
        **scores, feedback="Discuss concurrent writes.", missing_concepts=["Concurrency"],
    )
    evaluate = AsyncMock(return_value=(evaluation, calculate_weighted_overall_score(**scores)))
    monkeypatch.setattr(interviews, "evaluate_candidate_answer", evaluate)
    result = post(client, path + "/evaluate", {
        "answer_id": saved["answer_id"], "question_text": "Old client prompt",
        "expected_concepts": [],
    })
    assert result["overall_score"] == 7.0
    assert evaluate.await_args.kwargs["question_text"] == first["question_text"]
    assert evaluate.await_args.kwargs["expected_concepts"] == first["expected_concepts"]
    follow = AsyncMock(return_value=FollowUpQuestionOutput(
        question_text="How would you handle simultaneous writes?", probing_reason="Concurrency",
    ))
    monkeypatch.setattr(interviews, "generate_follow_up_question", follow)
    extra = post(client, path + "/questions/1/follow-up", {"primary_question_number": 1})
    assert follow.await_args.kwargs["primary_question_text"] == first["question_text"]
    assert follow.await_args.kwargs["evaluation_feedback"] == evaluation.feedback
    post(client, path + "/advance", expected=409)
    reply = path + "/follow-ups/" + extra["id"] + "/answer"
    post(client, reply, {"answer_text": "Enforce a unique key."})
    assert post(client, path + "/advance")["question_number"] == 2
    post(client, reply, {"answer_text": "Delayed retry"}, 409)
    post(client, path + "/questions/1/follow-up", expected=409)
    answer(client, path, 2, "Second answer.")
    assert post(client, path + "/advance")["question_number"] == 3
    answer(client, path, 2, "Stale retry", 409)
    answer(client, path, 3, "Third answer.")
    assert post(client, path + "/advance")["status"] == "completed"
    post(client, path + "/evaluate", {"question_number": 3}, 409)
    report = client.get(path + "/report").json()
    assert (report["answered_questions"], report["evaluated_questions"]) == (3, 1)
    assert report["overall_score"] == 7
    items = report["per_question_results"]
    assert items[0]["follow_ups"][0]["candidate_answer"] == "Enforce a unique key."
    assert items[1]["overall_score"] is None
    assert client.get(path + "/report").json()["report_id"] == report["report_id"]
    history = client.get(INTERVIEWS + "/history").json()
    assert len(history) == 1 and history[0]["score"] == 70
    assert len(history[0]["primary_answer_times"]) == 3

    changed = "New-Local-Sample-123"
    post(client, AUTH + "/change-password", {
        "current_password": credentials["password"],
        "new_password": changed, "confirm_password": changed,
    })
    post(client, AUTH + "/logout")
    assert client.get(INTERVIEWS + "/history").status_code == 401
    post(client, AUTH + "/login", {**credentials, "password": changed})
    assert client.get(path + "/report").json()["report_id"] == report["report_id"]


def test_offline_interruption_and_legacy_retries(client, memory):
    path = start(client)
    saved = answer(client, path, 1, "Stored offline response.")
    post(client, path + "/evaluate", {"answer_id": saved["answer_id"]}, 503)
    assert client.get(path + "/answers").json()[0]["answer_text"] == "Stored offline response."
    with Session(memory) as db:
        db.add(CandidateAnswerModel(
            id="legacy-repeat", session_id=saved["session_id"], question_number=1,
            answer_text="Revised response.", submitted_at=datetime.now(timezone.utc),
        ))
        db.commit()
    post(client, path + "/complete")
    report = client.get(path + "/report").json()
    assert report["answered_questions"] == 1
    assert report["per_question_results"][0]["answer_text"] == "Revised response."
    assert report["overall_score"] is None
    assert report["performance_rating"] == "Not Evaluated"
    assert report["study_recommendations"] == []
    assert "offline mode" in report["summary_narrative"].lower()


def test_early_exit_without_answers(client, monkeypatch):
    path = start(client)
    post(client, path + "/complete")
    provider = AsyncMock()
    monkeypatch.setattr(settings, "OPENROUTER_API_KEY", "test-only")
    monkeypatch.setattr("app.services.openrouter_service.generate_openrouter_report_narrative", provider)
    report = client.get(path + "/report").json()
    provider.assert_not_awaited()
    assert report["answered_questions"] == report["evaluated_questions"] == 0
    assert report["overall_score"] is None
    assert "challenges completed" not in report["summary_narrative"]


@pytest.mark.parametrize("invalid", [True, False, "8", 11, float("nan")])
def test_provider_scores_must_be_numbers(invalid):
    with pytest.raises(ValidationError):
        GeminiEvaluationOutput(
            correctness=invalid, technical_depth=6, edge_cases=6, communication=6,
            feedback="Example assessment.",
        )


@pytest.mark.parametrize("key", ["GEMINI_API_KEY", "OPENROUTER_API_KEY"])
@pytest.mark.parametrize("body", [
    b"not json", b"null", b'{"choices":[null],"candidates":[null]}',
    b'{"choices":[{"message":{"content":[]}}],"candidates":[{"content":{"parts":[{"text":[]}]}}]}',
])
def test_bad_provider_reply_preserves_saved_answer(client, monkeypatch, key, body):
    path = start(client)
    saved = answer(client, path, 1, "Saved before calling the provider.")
    monkeypatch.setattr(settings, key, "test-only")
    send = AsyncMock(return_value=httpx.Response(200, content=body))
    monkeypatch.setattr(httpx.AsyncClient, "post", send)
    post(client, path + "/evaluate", {"answer_id": saved["answer_id"]}, 502)
    send.assert_awaited_once()
    post(client, path + "/complete")
    report = client.get(path + "/report").json()
    assert report["per_question_results"][0]["answer_text"] == saved["answer_text"]
    assert report["evaluated_questions"] == 0
    assert report["overall_score"] is None


def test_generated_question_cannot_change_active_turn(client, monkeypatch):
    from app.schemas.interview import InterviewQuestionSchema

    question = InterviewQuestionSchema(
        question_number=7, difficulty="Junior", topic="Retries",
        question_text="How do you handle duplicate retries?",
    )
    monkeypatch.setattr(interviews, "generate_interview_question", AsyncMock(return_value=question))
    path = start(client)
    answer(client, path, 1, "Use unique keys.")
    next_turn = post(client, path + "/advance")
    saved = client.get(path + "/current-question").json()
    assert next_turn["question_number"] == next_turn["current_question"]["question_number"] == 2
    assert saved["question_number"] == 2
    assert next_turn["current_question"]["difficulty"] == saved["difficulty"] == "Senior"
