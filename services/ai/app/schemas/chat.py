from __future__ import annotations

import base64
import binascii
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class ApprovalAnswer(BaseModel):
    id: str = Field(description="Interrupt id from the `approval_request` event")
    approved: bool


class UserTextPart(BaseModel):
    type: Literal["text"] = "text"
    text: str = Field(max_length=4000)


class UserFilePart(BaseModel):
    type: Literal["file"] = "file"
    name: str = Field(max_length=100)
    media_type: Literal["text/plain", "text/markdown", "text/csv", "application/json"]
    data: str = Field(max_length=4100, pattern=r"^data:(text/plain|text/markdown|text/csv|application/json);base64,[A-Za-z0-9+/]*={0,2}$")

    @model_validator(mode="after")
    def _valid_data(self) -> UserFilePart:
        prefix, encoded = self.data.split(",", 1)
        if prefix != f"data:{self.media_type};base64":
            raise ValueError("file content type does not match data")
        try:
            decoded = base64.b64decode(encoded, validate=True)
            decoded.decode("utf-8")
        except (binascii.Error, UnicodeDecodeError) as error:
            raise ValueError("file must contain valid UTF-8 text") from error
        if len(decoded) > 3000:
            raise ValueError("file exceeds 3,000 bytes")
        return self


class ChatRequest(BaseModel):
    message: str | None = Field(default=None, min_length=1, max_length=4000)
    conversation_id: str | None = Field(
        default=None, description="Omit to start a new conversation"
    )
    checkpoint_id: str | None = Field(
        default=None,
        description=(
            "Resume from this checkpoint of the conversation instead of its latest "
            "state, forking the thread — used to restore an earlier point in the chat"
        ),
    )
    approvals: list[ApprovalAnswer] | None = Field(
        default=None,
        description=(
            "Answers to a turn paused for approval (e.g. add_expense). Sent instead "
            "of `message`; resumes that turn rather than starting a new one"
        ),
    )
    user_parts: list[UserTextPart | UserFilePart] | None = Field(default=None, max_length=2)

    @model_validator(mode="after")
    def _message_or_approvals(self) -> ChatRequest:
        if bool(self.message) == bool(self.approvals):
            raise ValueError("send either `message` or `approvals`")
        if self.approvals and not self.conversation_id:
            raise ValueError("`approvals` needs the `conversation_id` of the paused turn")
        if self.approvals and self.user_parts:
            raise ValueError("`user_parts` cannot accompany approval answers")
        if self.user_parts and sum(part.type == "file" for part in self.user_parts) > 1:
            raise ValueError("only one file is supported")
        return self


class RestoreRequest(BaseModel):
    checkpoint_id: str


class BranchRequest(BaseModel):
    message_index: int = Field(ge=0)
    original_text: str = Field(max_length=4000)


class ToolCallTrace(BaseModel):
    name: str
    args: dict
    result_preview: str


class ChatResponse(BaseModel):
    conversation_id: str
    reply: str
    tool_calls: list[ToolCallTrace] = Field(default_factory=list)
