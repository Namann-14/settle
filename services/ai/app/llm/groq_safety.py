"""Preserve structured Groq refusal signals omitted by langchain-groq."""
from typing import Any, AsyncIterator

from langchain_core.messages import AIMessageChunk
from langchain_core.outputs import ChatGenerationChunk
from langchain_groq import ChatGroq
from langchain_groq.chat_models import _convert_chunk_to_message_chunk


class SafetyAwareChatGroq(ChatGroq):
    def _create_chat_result(self, response, params):
        raw = response if isinstance(response, dict) else response.model_dump()
        result = super()._create_chat_result(raw, params)
        for choice, generation in zip(raw.get("choices", []), result.generations):
            refusal = (choice.get("message") or {}).get("refusal")
            if refusal:
                generation.message.additional_kwargs["refusal"] = refusal
        return result

    async def _astream(self, messages, stop=None, run_manager=None, **kwargs: Any) -> AsyncIterator[ChatGenerationChunk]:
        message_dicts, params = self._create_message_dicts(messages, stop)
        params = {**params, **kwargs, "stream": True}
        chunk_class = AIMessageChunk
        async for raw in await self.async_client.create(messages=message_dicts, **params):
            chunk = raw if isinstance(raw, dict) else raw.model_dump()
            if not chunk.get("choices"):
                continue
            choice = chunk["choices"][0]
            message = _convert_chunk_to_message_chunk(chunk, chunk_class)
            refusal = (choice.get("delta") or {}).get("refusal")
            if refusal:
                message.additional_kwargs["refusal"] = refusal
            info = {}
            if reason := choice.get("finish_reason"):
                info.update(finish_reason=reason, model_name=self.model_name,
                            service_tier=params.get("service_tier") or self.service_tier)
                if fingerprint := chunk.get("system_fingerprint"):
                    info["system_fingerprint"] = fingerprint
                if effort := params.get("reasoning_effort") or self.reasoning_effort:
                    info["reasoning_effort"] = effort
            logprobs = choice.get("logprobs")
            if logprobs:
                info["logprobs"] = logprobs
            if info:
                message = message.model_copy(update={"response_metadata": info})
            chunk_class = message.__class__
            generation = ChatGenerationChunk(message=message, generation_info=info or None)
            if run_manager:
                await run_manager.on_llm_new_token(token=generation.text, chunk=generation, logprobs=logprobs)
            yield generation
