from langchain_core.messages import AIMessage, AIMessageChunk

from app.routes.chat import _guardrail_reason
from app.llm.groq_safety import SafetyAwareChatGroq


def test_recognizes_explicit_provider_safety_signals():
    assert _guardrail_reason(AIMessage(content="", response_metadata={"finish_reason": "content_filter"})) == "content-filter"
    assert _guardrail_reason(AIMessageChunk(content="", response_metadata={"finish_reason": "content-filter"})) == "content-filter"
    assert _guardrail_reason(AIMessage(content="", additional_kwargs={"refusal": "Cannot help"})) == "refusal"
    assert _guardrail_reason(AIMessage(content="I cannot answer that.")) is None


def test_groq_non_streaming_refusal_survives_adapter():
    model = SafetyAwareChatGroq(model="test", api_key="test")
    result = model._create_chat_result({"choices": [{"message": {"role": "assistant", "content": None, "refusal": "Declined"}, "finish_reason": "stop"}]}, {})
    assert _guardrail_reason(result.generations[0].message) == "refusal"


def test_groq_streaming_refusal_survives_adapter():
    import asyncio
    from types import SimpleNamespace
    from unittest.mock import AsyncMock

    async def events():
        yield {"choices": [{"delta": {"role": "assistant", "content": None, "refusal": "Declined"}, "finish_reason": None}]}
        yield {"choices": [{"delta": {}, "finish_reason": "stop"}]}

    model = SafetyAwareChatGroq(model="test", api_key="test").model_copy(update={"async_client": SimpleNamespace(create=AsyncMock(return_value=events()))})
    async def collect():
        return [item async for item in model._astream([])]
    result = asyncio.run(collect())
    assert _guardrail_reason(result[0].message) == "refusal"
