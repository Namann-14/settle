"use client";

import type { ChatMessage } from "@/lib/chat-types";

/** Shows only values actually reported by completed chat-model calls. */
export function ChatTokenUsage({ messages }: { messages: readonly ChatMessage[] }) {
  const usage = messages.findLast((message) => message.role === "assistant")
    ?.parts.findLast((part) => part.type === "data-usage");
  if (!usage || usage.type !== "data-usage") return null;
  const { inputTokens, outputTokens, totalTokens, calls, lastInputTokens } = usage.data;
  const format = (value: number) => value.toLocaleString();
  return <details className="relative text-xs text-muted-foreground">
    <summary className="cursor-pointer rounded px-2 py-1 hover:bg-muted focus-visible:outline focus-visible:outline-2">
      Latest model input: {format(lastInputTokens)} tokens
    </summary>
    <div className="absolute right-0 bottom-full z-30 mb-2 w-64 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg">
      <p className="font-medium">Usage for this reply</p>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
        <dt>Input tokens</dt><dd className="text-right tabular-nums">{format(inputTokens)}</dd>
        <dt>Output tokens</dt><dd className="text-right tabular-nums">{format(outputTokens)}</dd>
        <dt>Total tokens</dt><dd className="text-right tabular-nums">{format(totalTokens)}</dd>
        <dt>Model calls</dt><dd className="text-right tabular-nums">{format(calls)}</dd>
      </dl>
      <p className="mt-2 text-muted-foreground">Totals cover completed chat-model calls for this reply, including calls before an approval.</p>
    </div>
  </details>;
}
