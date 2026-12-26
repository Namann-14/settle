from app.agents.chat_agent.usage import add_model_usage


def test_provider_usage_accumulates_over_multiple_model_calls():
    parts = []
    assert add_model_usage(parts, {"input_tokens": 100, "output_tokens": 20, "total_tokens": 120}) == {
        "type": "usage", "input_tokens": 100, "output_tokens": 20,
        "total_tokens": 120, "last_input_tokens": 100, "calls": 1,
    }
    # The existing persisted part can also be reused after an approval resume.
    add_model_usage(parts, {"input_tokens": 150, "output_tokens": 10, "total_tokens": 160})
    assert parts == [{"type": "usage", "input_tokens": 250, "output_tokens": 30,
                      "total_tokens": 280, "last_input_tokens": 150, "calls": 2}]


def test_unreported_or_invalid_usage_does_not_create_fake_zeroes():
    parts = []
    for usage in (None, {}, {"input_tokens": 3},
                  {"input_tokens": True, "output_tokens": 1, "total_tokens": 2},
                  {"input_tokens": -1, "output_tokens": 1, "total_tokens": 0}):
        assert add_model_usage(parts, usage) is None
    assert parts == []


def test_stream_emits_and_saves_each_completed_model_call_once(monkeypatch):
    import asyncio
    import json
    from unittest.mock import AsyncMock

    from langchain_core.messages import AIMessage
    import app.routes.chat as chat
    from app.schemas.chat import ChatRequest

    class Graph:
        async def astream(self, *args, **kwargs):
            for counts in ((100, 20, 120), (150, 10, 160)):
                usage = dict(zip(("input_tokens", "output_tokens", "total_tokens"), counts))
                yield "updates", {"call_model": {"messages": [AIMessage(content="", usage_metadata=usage)]}}

    save = AsyncMock()
    monkeypatch.setattr(chat, "get_chat_graph", lambda: Graph())
    monkeypatch.setattr(chat, "build_request_context", AsyncMock(return_value=type("Context", (), {"user_id": "u"})()))
    monkeypatch.setattr(chat, "_prepare_turn", AsyncMock(return_value=("thread", {}, [])))
    monkeypatch.setattr(chat, "_head_checkpoint_id", AsyncMock(return_value="checkpoint"))
    monkeypatch.setattr(chat, "_pending_approvals", AsyncMock(return_value=[]))
    monkeypatch.setattr(chat.chat_store, "append_turn", save)

    async def collect():
        response = await chat.chat_stream(ChatRequest(message="hello"), "token")
        return [chunk async for chunk in response.body_iterator]

    chunks = asyncio.run(collect())
    events = [json.loads(chunk.removeprefix("data: ").strip()) for chunk in chunks if chunk != "data: [DONE]\n\n"]
    usage_events = [event["usage"] for event in events if "usage" in event]
    assert [event["calls"] for event in usage_events] == [1, 2]
    saved = save.await_args.kwargs["assistant_parts"]
    assert [part for part in saved if part["type"] == "usage"] == [{
        "type": "usage", "input_tokens": 250, "output_tokens": 30,
        "total_tokens": 280, "calls": 2, "last_input_tokens": 150,
    }]


def test_approval_resume_adds_to_saved_usage(monkeypatch):
    import asyncio
    from unittest.mock import AsyncMock
    from langchain_core.messages import AIMessage
    import app.routes.chat as chat
    from app.schemas.chat import ChatRequest

    class Graph:
        async def astream(self, *args, **kwargs):
            yield "updates", {"call_model": {"messages": [AIMessage(content="", usage_metadata={
                "input_tokens": 150, "output_tokens": 10, "total_tokens": 160,
            })]}}

    old = {"type": "usage", "input_tokens": 100, "output_tokens": 20,
           "total_tokens": 120, "calls": 1, "last_input_tokens": 100}
    saved = AsyncMock()
    pending = [{"id": "approval", "tool_call_id": "tool"}]
    monkeypatch.setattr(chat, "get_chat_graph", lambda: Graph())
    monkeypatch.setattr(chat, "build_request_context", AsyncMock(return_value=type("Context", (), {"user_id": "u"})()))
    monkeypatch.setattr(chat, "_authorize_thread", AsyncMock(return_value={}))
    monkeypatch.setattr(chat, "_pending_approvals", AsyncMock(side_effect=[pending, []]))
    monkeypatch.setattr(chat, "_head_checkpoint_id", AsyncMock(return_value="checkpoint"))
    monkeypatch.setattr(chat.chat_store, "get_last_assistant", AsyncMock(return_value={"id": "m", "parts": [old]}))
    monkeypatch.setattr(chat.chat_store, "update_assistant", saved)

    async def collect():
        request = ChatRequest(conversation_id="thread", approvals=[{"id": "approval", "approved": False}])
        response = await chat.chat_stream(request, "token")
        return [chunk async for chunk in response.body_iterator]

    asyncio.run(collect())
    assert saved.await_args.kwargs["parts"] == [{
        "type": "usage", "input_tokens": 250, "output_tokens": 30,
        "total_tokens": 280, "calls": 2, "last_input_tokens": 150,
    }]
