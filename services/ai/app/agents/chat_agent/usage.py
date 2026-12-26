"""Accumulate provider-reported usage for a single chat turn."""

from __future__ import annotations

from typing import Any


def add_model_usage(parts: list[dict[str, Any]], usage: Any) -> dict[str, Any] | None:
    """Record one completed model call, preserving totals over tool/approval steps.

    Usage is optional: stopped requests and providers that do not report it
    should not be presented as zero. The last input count describes the latest
    model call; the other counts are summed across model calls in this turn.
    """
    if not isinstance(usage, dict):
        return None
    names = ("input_tokens", "output_tokens", "total_tokens")
    if any(type(usage.get(name)) is not int or usage[name] < 0 for name in names):
        return None
    previous = next((part for part in parts if part.get("type") == "usage"), None)
    if previous is None:
        previous = {"type": "usage", "input_tokens": 0, "output_tokens": 0, "total_tokens": 0, "calls": 0, "last_input_tokens": 0}
        parts.append(previous)
    for name in names:
        previous[name] += usage[name]
    previous["calls"] += 1
    previous["last_input_tokens"] = usage["input_tokens"]
    return previous
