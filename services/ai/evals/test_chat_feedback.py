import asyncio
from contextlib import asynccontextmanager
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.routes import chat_feedback


class Cursor:
    def __init__(self, result):
        self.result = result

    async def fetchone(self):
        return self.result

    async def fetchall(self):
        return self.result


class Connection:
    def __init__(self, results):
        self.results = iter(results)
        self.calls = []

    async def execute(self, sql, args):
        self.calls.append((sql, args))
        return Cursor(next(self.results))


def install_backend(monkeypatch, connection):
    async def context(_token):
        return SimpleNamespace(user_id="owner-1")

    @asynccontextmanager
    async def connect():
        yield connection

    monkeypatch.setattr(chat_feedback, "build_request_context", context)
    monkeypatch.setattr(chat_feedback, "get_pool", lambda: SimpleNamespace(connection=connect))


def test_feedback_is_scoped_to_authenticated_owner_and_saved_message(monkeypatch):
    connection = Connection([{"message_id": "saved-id"}])
    install_backend(monkeypatch, connection)
    body = chat_feedback.FeedbackInput(checkpoint_id="checkpoint", rating="negative", reasons=["Unsafe"], comment="Bad")
    assert asyncio.run(chat_feedback.put_feedback("thread", body, "token")) == {"ok": True}
    sql, params = connection.calls[0]
    assert "t.user_id = %s" in sql and "m.role = 'assistant'" in sql
    assert params[-3:] == ("thread", "owner-1", "checkpoint")


def test_feedback_rejects_unknown_or_other_users_reply(monkeypatch):
    connection = Connection([None])
    install_backend(monkeypatch, connection)
    body = chat_feedback.FeedbackInput(checkpoint_id="other", rating="positive")
    with pytest.raises(HTTPException) as exc:
        asyncio.run(chat_feedback.put_feedback("thread", body, "token"))
    assert exc.value.status_code == 404


def test_feedback_list_checks_thread_owner_before_reading(monkeypatch):
    connection = Connection([None])
    install_backend(monkeypatch, connection)
    with pytest.raises(HTTPException) as exc:
        asyncio.run(chat_feedback.list_feedback("other-thread", "token"))
    assert exc.value.status_code == 404
    assert len(connection.calls) == 1
    assert connection.calls[0][1] == ("other-thread", "owner-1")


def test_feedback_input_is_bounded():
    with pytest.raises(ValidationError):
        chat_feedback.FeedbackInput(checkpoint_id="x", rating="positive", comment="x" * 2001)
    with pytest.raises(ValidationError):
        chat_feedback.FeedbackInput(checkpoint_id="x", rating="negative", reasons=["Unknown"])
