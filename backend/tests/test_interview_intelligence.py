"""Policy and multi-request tests with real handlers, isolated storage and no live AI."""
import json
from datetime import datetime, timezone
from unittest.mock import AsyncMock

import httpx
import pytest

from app.api.v1.endpoints import interviews
from app.core.config import settings
from app.models.interview import AnswerEvaluationModel, CandidateAnswerModel, PrimaryQuestionModel
from app.schemas.interview import (
    FollowUpQuestionOutput, GeminiEvaluationOutput,
    SeniorityLevel, TurnOptions, calculate_weighted_overall_score,
)
from app.services.interview_intelligence import (
    History, QuestionPlan, ground_evaluation, is_repeat, plan_question, probe_again,
    question_guidance, ranked_gaps,
)
from tests.test_readiness_journeys import AUTH, INTERVIEWS, answer, client, memory, post, start


def setup(client, role="Backend Engineer", level="Senior", language="Python", count=3):
    data = post(client, INTERVIEWS + "/config", {
        "role": role, "primary_language": language, "difficulty": level, "question_count": count,
    })
    return INTERVIEWS + "/" + data["session_id"]


def evaluation(score=9, **extra):
    scores = {k: score for k in ("correctness", "technical_depth", "edge_cases", "communication")}
    return GeminiEvaluationOutput(
        **scores, feedback="Trace the competing writes.", **extra,
    ), calculate_weighted_overall_score(**scores)


@pytest.mark.parametrize(("role", "level", "terms"), [
    ("Frontend Engineer", "Junior", ["accessibility", "one concrete example"]),
    ("Data Engineer", "Mid", ["lineage", "implementation choices"]),
    ("Backend Engineer", "Senior", ["transactional", "failure recovery"]),
    ("Site Reliability Engineer", "Staff", ["telemetry", "migration risks"]),
])
def test_role_and_level_guidance(role, level, terms):
    prompt = question_guidance(role, SeniorityLevel(level), QuestionPlan())
    assert all(term in prompt for term in terms)


@pytest.mark.parametrize(("score", "gaps", "enabled", "depth"), [
    (9, [], True, "deepen"), (9, [], False, "standard"), (4, [], True, "clarify"),
    (8, ["Ordering"], True, "probe"), (6, [], True, "probe"), (None, [], True, "standard"),
])
def test_next_question_uses_only_completed_evaluation(client, monkeypatch, score, gaps, enabled, depth):
    path = start(client)
    answer(client, path, 1, "I propose a durable transaction.")
    if score is not None:
        monkeypatch.setattr(interviews, "evaluate_candidate_answer",
                            AsyncMock(return_value=evaluation(score, missing_concepts=gaps)))
        post(client, path + "/evaluate", {"question_number": 1})
    generate = AsyncMock(wraps=interviews.generate_interview_question)
    monkeypatch.setattr(interviews, "generate_interview_question", generate)
    result = post(client, path + "/advance", {"adaptive": enabled, "overall_score": 10})
    plan = generate.await_args.kwargs["plan"]
    assert plan.depth == depth
    assert plan.memory[0]["gaps"] == gaps
    assert result["total_questions"] == 3
    assert result["current_question"]["difficulty"] == "Senior"
    assert result["question_number"] == 2


def test_repetition_and_bounded_memory():
    questions, answers = [], []
    for n in range(1, 6):
        questions.append(PrimaryQuestionModel(question_number=n, topic=str(n), question_text="Question"))
        answers.append(CandidateAnswerModel(
            id=str(n), question_number=n, submitted_at=datetime.now(timezone.utc),
            answer_text="Same words " * 100,
            evaluation=AnswerEvaluationModel(correctness_score=9, technical_depth_score=9,
                                             edge_cases_score=9, overall_score=9),
        ))
    plan = plan_question(questions, answers, [], TurnOptions(adaptive=True), History())
    assert plan.depth == "probe" and plan.memory[-1]["repeated_answer"]
    assert [item["number"] for item in plan.memory] == [3, 4, 5]
    assert len(plan.memory[-1]["explanation"]) <= 320
    assert [t["number"] for t in plan.earlier] == [1, 2]
    assert len(plan.earlier[0]["explanation"]) <= 90
    assert is_repeat("What IF the write races?", ["What if the write races!"])


@pytest.mark.parametrize("language", ["Python", "Java", "SQL"])
def test_ten_unique_offline_turns_stay_unscored(client, language):
    path = setup(client, language=language, count=10)
    result = post(client, path + "/start")
    prompts, topics = set(), set()
    for n in range(1, 11):
        current = result["current_question"]
        assert current["question_number"] == n
        assert current["question_text"] not in prompts
        assert current["topic"] not in topics
        prompts.add(current["question_text"])
        topics.add(current["topic"])
        answer(client, path, n, "No live grading in this exercise.")
        result = post(client, path + "/advance", {"adaptive": True})
    report = client.get(path + "/report").json()
    assert report["evaluated_questions"] == 0 and report["overall_score"] is None


@pytest.mark.parametrize("provider", ["GEMINI_API_KEY", "OPENROUTER_API_KEY"])
def test_provider_contracts_use_the_same_context_and_verified_evidence(client, monkeypatch, provider):
    monkeypatch.setattr(settings, provider, "synthetic")
    prompts = []
    question = dict(topic="Retries", question_text="How do you handle a duplicate payment?",
                    difficulty="Junior", expected_concepts=["Idempotency"])
    outputs = iter([
        question,
        dict(correctness=3, technical_depth=4, edge_cases=5, communication=8,
             feedback="A retry can apply a write twice.", evidence="Retries are always safe",
             misconception="Idempotency", strengths=[], missing_concepts=[], suggestions=[]),
        dict(question_text="What changes if the acknowledgement is lost?", probing_reason="Retries"),
        dict(question_text="How could two workers share a request key?", probing_reason="Contention"),
        question,
    ])

    async def respond(self, url, **kwargs):
        payload = kwargs["json"]
        prompts.append(json.dumps(payload))
        content = json.dumps(next(outputs))
        if provider == "OPENROUTER_API_KEY":
            return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": content}]}}]})

    monkeypatch.setattr(httpx.AsyncClient, "post", respond)
    path = setup(client)
    first = post(client, path + "/start")["current_question"]
    assert "transactional" in prompts[0] and "Senior" in prompts[0]
    assert first["difficulty"] == "Senior"
    answer(client, path, 1, "Retries are always safe.")
    result = post(client, path + "/evaluate", {"question_number": 1})
    assert "repetition" in prompts[1] and "no credit" in prompts[1]
    assert result["overall_score"] == 4.4 and result["follow_up_recommended"]
    assert result["evidence"] == "Retries are always safe" and result["suggestions"]
    assert result["missing_concepts"] == ["Misconception about Idempotency"]
    probe_path = path + "/questions/1/follow-up"
    first_probe = post(client, probe_path)
    assert "Retries are always safe" in prompts[2] and "Idempotency" in prompts[2]
    post(client, probe_path, expected=409)
    response = post(client, path + "/follow-ups/" + first_probe["id"] + "/answer",
                    {"answer_text": "I'm not sure", "adaptive": True})
    assert response["follow_up_recommended"]
    second = post(client, probe_path)
    assert first_probe["question_text"] in prompts[3] and "I'm not sure" in prompts[3]
    assert "change the condition" in prompts[3]
    reply = post(client, path + "/follow-ups/" + second["id"] + "/answer",
                 {"answer_text": "Use a unique constraint.", "adaptive": True})
    assert not reply["follow_up_recommended"]
    post(client, probe_path, expected=409)
    following = post(client, path + "/advance", {"adaptive": True})["current_question"]
    assert following["question_text"] != first["question_text"]
    assert "Use a unique constraint." in prompts[4] and "foundational assumption" in prompts[4]
    assert "Retries are always safe" in prompts[4]
    assert len(prompts) == 5

    monkeypatch.setattr(interviews, "generate_report_narrative", AsyncMock(side_effect=RuntimeError()))
    post(client, path + "/complete")
    report = client.get(path + "/report").json()
    assert report["overall_score"] == 4.4
    assert report["per_question_results"][0]["evidence"] == result["evidence"]
    assert report["improvement_areas"] == ["Misconception about Idempotency"]
    assert "Replay one request" in report["study_recommendations"][0]
    assert client.get(path + "/report").json()["report_id"] == report["report_id"]
    interviews.generate_report_narrative.assert_awaited_once()


def test_unsupported_quote_does_not_become_a_finding():
    model, _ = evaluation(4, evidence="not actually said", misconception="Data races")
    result = ground_evaluation("A concise answer.", model)
    assert not result.evidence and not result.misconception and not result.missing_concepts
    assert result.correctness == 4
    assert not probe_again("Same", "Same", False, 1, 1, 3)
    assert probe_again("Same", "same.", True, 1, 1, 3)
    assert not probe_again("Same", "Same", True, 1, 2, 3)
    assert not probe_again("Same", "Same", True, 3, 1, 3)
    assert not probe_again("Use versioned keys.", "Same", True, 1, 1, 3)


def test_repeated_probe_never_creates_a_pending_turn(client, monkeypatch):
    path = start(client)
    prompt = client.get(path + "/question").json()["question_text"]
    answer(client, path, 1, "Saved response.")
    monkeypatch.setattr(interviews, "generate_follow_up_question", AsyncMock(
        return_value=FollowUpQuestionOutput(question_text=prompt, probing_reason="duplicate")))
    post(client, path + "/questions/1/follow-up", expected=502)
    assert client.get(path + "/questions/1/follow-ups").json() == []
    assert post(client, path + "/advance")["question_number"] == 2


def test_personalization_requires_consent_matching_owner_role_and_independent_results(client, monkeypatch):
    def register(name):
        post(client, AUTH + "/signup", {
            "full_name": "Local Candidate", "email": name + "@example.com",
            "password": "Example-Test-123", "confirm_password": "Example-Test-123",
        }, 201)

    generate = AsyncMock(wraps=interviews.generate_interview_question)
    monkeypatch.setattr(interviews, "generate_interview_question", generate)

    def history(role="Backend Engineer", enabled=True):
        path = setup(client, role=role)
        post(client, path + "/start", {"personalize": enabled})
        return generate.await_args.kwargs["plan"].history

    register("first")
    for index in range(2):
        path = start(client)
        answer(client, path, 1, "Private sample for the older session.")
        monkeypatch.setattr(interviews, "evaluate_candidate_answer", AsyncMock(
            return_value=evaluation(4, missing_concepts=["Caching customer-specific-name", "Caching"])))
        post(client, path + "/evaluate", {"question_number": 1})
        post(client, path + "/advance")
        answer(client, path, 2, "I apply backpressure.")
        monkeypatch.setattr(interviews, "evaluate_candidate_answer", AsyncMock(return_value=evaluation()))
        post(client, path + "/evaluate", {"question_number": 2})
        post(client, path + "/complete")
        if index == 0:
            assert history() == History()
    result = history()
    assert result.priorities == ("Caching",)
    assert "Scalability" in result.practiced
    assert "customer-specific" not in str(result)
    personalized = setup(client)
    first = post(client, personalized + "/start", {"personalize": True})["current_question"]
    assert first["topic"] == "Stale cache entries"
    assert history(enabled=False) == History()
    assert history(role="Data Engineer") == History()
    post(client, AUTH + "/logout")
    assert history() == History()
    register("second")
    assert history() == History()


def test_ranked_gaps_count_distinct_questions():
    assert ranked_gaps([
        AnswerEvaluationModel(missing_concepts=["Ordering", "Indexing", "indexing"]),
        AnswerEvaluationModel(missing_concepts=["INDEXING"]),
    ]) == ["Indexing", "Ordering"]

@pytest.mark.parametrize(("role", "level", "topic", "expectation"), [
    ("Frontend Engineer", "Junior", "Stale search results", "expected output"),
    ("Data Engineer", "Senior", "Late events", "trade-off"),
    ("Backend Engineer", "Junior", "Input validation", "expected output"),
    ("Web Architect", "Staff", "Stale search results", "rollback trigger"),
])
def test_role_appropriate_local_fallback(client, role, level, topic, expectation):
    path = setup(client, role=role, level=level)
    current = post(client, path + "/start")["current_question"]
    assert current["topic"] == topic and current["difficulty"] == level
    assert expectation in current["question_text"] and "Python" in current["question_text"]


def test_personalization_off_requires_no_extra_read(client, monkeypatch):
    from app.services import interview_intelligence

    fetch = AsyncMock(side_effect=AssertionError("unexpected history query"))
    monkeypatch.setattr(interview_intelligence, "select", fetch)
    path = start(client)
    answer(client, path, 1, "Saved response")
    post(client, path + "/advance")
    fetch.assert_not_called()


def test_probe_is_distinct_across_primary_turns(client, monkeypatch):
    path = start(client)
    answer(client, path, 1, "Persist the operation ID.")
    probe = FollowUpQuestionOutput(question_text="What happens to two racing requests?",
                                   probing_reason="Concurrency")
    generate = AsyncMock(return_value=probe)
    monkeypatch.setattr(interviews, "generate_follow_up_question", generate)
    first = post(client, path + "/questions/1/follow-up")
    post(client, path + "/follow-ups/" + first["id"] + "/answer", {"answer_text": "A unique key."})
    post(client, path + "/advance")
    answer(client, path, 2, "Bound the queue.")
    post(client, path + "/questions/2/follow-up", expected=502)
    assert probe.question_text in generate.await_args.kwargs["previous_prompts"]
    assert client.get(path + "/questions/2/follow-ups").json() == []
    assert post(client, path + "/advance")["question_number"] == 3
