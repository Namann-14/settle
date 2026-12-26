"use client";

import { useState } from "react";
import { useAuiState } from "@assistant-ui/react";
import { ToolTimeline } from "@/components/tool-timeline";
import { readableArgs, toolStep } from "@/components/chat/tool-steps";

/** An ordered overview of the actual tool calls in a single activity group. */
export function ActivityTimeline({ indices }: { indices: readonly number[] }) {
  const parts = useAuiState((state) => state.message.parts);
  const [open, setOpen] = useState(false);
  const calls = indices
    .map((index) => parts[index])
    .filter((part) => part?.type === "tool-call");
  if (!calls.length) return null;

  const steps = calls.map((part) => {
    const tool = toolStep(part.toolName);
    const running = part.status.type === "running";
    return {
      id: part.toolCallId,
      verb: part.isError ? `${tool.done} (failed)` : running ? tool.active : tool.done,
      chip: readableArgs(part.args).join(" · ") || part.toolName.replace(/_/g, " "),
      icon: tool.icon,
    };
  });
  // The catalog highlights its final row when streaming; don't mark a
  // completed final call as running just because an earlier call still is.
  const running = calls.at(-1)?.status.type === "running";
  return <ToolTimeline
    steps={steps}
    visibleSteps={steps.length}
    streaming={running}
    open={open}
    onOpenChange={setOpen}
    activeLabel="Tool activity"
    restingLabel={`${steps.length} ${steps.length === 1 ? "tool call" : "tool calls"}`}
    stats={[]}
    className="max-w-none"
  />;
}
