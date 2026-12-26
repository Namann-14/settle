import base64

import pytest
from pydantic import ValidationError

from app.schemas.chat import ChatRequest


def _file(content: bytes, media_type: str = "text/plain") -> dict:
    encoded = base64.b64encode(content).decode("ascii")
    return {"type": "file", "name": "notes.txt", "media_type": media_type,
            "data": f"data:{media_type};base64,{encoded}"}


def test_user_attachment_can_be_preserved_with_the_turn():
    request = ChatRequest(message="question and attachment", user_parts=[
        {"type": "text", "text": "question"}, _file(b"hello"),
    ])
    assert request.user_parts is not None
    assert request.user_parts[1].model_dump()["data"].endswith("aGVsbG8=")


def test_user_attachment_requires_bounded_utf8_and_matching_type():
    for part in [_file(b"x" * 3001), _file(b"\xff"), {**_file(b"ok"), "media_type": "text/csv"}]:
        with pytest.raises(ValidationError):
            ChatRequest(message="question", user_parts=[part])


def test_approval_cannot_include_new_attachment():
    with pytest.raises(ValidationError):
        ChatRequest(conversation_id="thread", approvals=[{"id": "a", "approved": False}],
                    user_parts=[_file(b"hello")])
