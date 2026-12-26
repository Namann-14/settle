"""Private, durable feedback attached to saved assistant replies."""
from typing import Literal

from fastapi import APIRouter, HTTPException
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field

from app.db.persistence import get_pool
from app.routes.deps import BearerToken
from app.services.context import build_request_context

router = APIRouter(prefix="/chat/threads", tags=["chat-feedback"])


class FeedbackInput(BaseModel):
    checkpoint_id: str = Field(min_length=1, max_length=200)
    rating: Literal["positive", "negative"]
    reasons: list[Literal["Not factual", "Didn't follow instructions", "Too long", "Unsafe"]] = Field(default_factory=list, max_length=4)
    comment: str = Field(default="", max_length=2000)


def _pool():
    pool = get_pool()
    if pool is None:
        raise HTTPException(status_code=503, detail="Feedback requires chat history storage")
    return pool


@router.get("/{thread_id}/feedback")
async def list_feedback(thread_id: str, token: BearerToken):
    ctx = await build_request_context(token)
    async with _pool().connection() as conn:
        owner = await (await conn.execute(
            "SELECT id FROM ai_chat_threads WHERE id = %s AND user_id = %s",
            (thread_id, ctx.user_id),
        )).fetchone()
        if owner is None:
            raise HTTPException(status_code=404, detail="Conversation not found")
        cursor = await conn.execute(
            "SELECT m.checkpoint_id, f.rating, f.reasons, f.comment "
            "FROM ai_chat_feedback f JOIN ai_chat_messages m ON m.id = f.message_id "
            "WHERE m.thread_id = %s AND f.user_id = %s AND m.checkpoint_id IS NOT NULL",
            (thread_id, ctx.user_id),
        )
        return {"feedback": await cursor.fetchall()}


@router.put("/{thread_id}/feedback")
async def put_feedback(thread_id: str, body: FeedbackInput, token: BearerToken):
    ctx = await build_request_context(token)
    async with _pool().connection() as conn:
        # Resolve the persisted message from its checkpoint: streaming UI IDs
        # are temporary and differ from the history row's ID after reload.
        cursor = await conn.execute(
            "INSERT INTO ai_chat_feedback (message_id, user_id, rating, reasons, comment) "
            "SELECT m.id, t.user_id, %s, %s, %s FROM ai_chat_messages m "
            "JOIN ai_chat_threads t ON t.id = m.thread_id "
            "WHERE t.id = %s AND t.user_id = %s AND m.role = 'assistant' AND m.checkpoint_id = %s "
            "ORDER BY m.seq DESC LIMIT 1 "
            "ON CONFLICT (message_id, user_id) DO UPDATE SET rating = EXCLUDED.rating, "
            "reasons = EXCLUDED.reasons, comment = EXCLUDED.comment, updated_at = now() "
            "RETURNING message_id",
            (body.rating, Jsonb(body.reasons if body.rating == "negative" else []),
             body.comment.strip() if body.rating == "negative" else "", thread_id, ctx.user_id, body.checkpoint_id),
        )
        if await cursor.fetchone() is None:
            raise HTTPException(status_code=404, detail="Reply not found")
    return {"ok": True}
