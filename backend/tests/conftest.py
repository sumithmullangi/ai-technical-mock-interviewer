"""Global pytest configuration and fixtures for backend test suite.

Ensures deterministic, hermetic test execution without live external API consumption.
"""
import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.core.config import settings
from app.db import session


@pytest.fixture(autouse=True)
def ensure_hermetic_test_environment(monkeypatch):
    """Use explicit fixtures for provider access, never workstation settings."""
    for key in ("GEMINI_API_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY"):
        monkeypatch.setattr(settings, key, None)
    # Validation-only requests still create a lazy session factory. Refuse any
    # unmocked database use instead of connecting to a developer database.
    monkeypatch.setattr(settings, "DATABASE_URL", None)
    monkeypatch.setattr(session, "_engine", None)
    monkeypatch.setattr(session, "_sessionmaker", async_sessionmaker())
