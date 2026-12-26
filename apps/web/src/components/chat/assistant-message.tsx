"use client";

import { ToolCall } from "@/components/tool-call";
import { RunActivity } from "@/components/run-activity";
import { ThinkingIndicator } from "@/components/thinking-indicator";
import { DataTable } from "@/components/data-table";
import { GenerativeWeather } from "@/components/chat/generative-weather";
import { ActivityTimeline } from "@/components/chat/activity-timeline";
import { StreamingText } from "@/components/chat/catalog/streaming-text";
import { GuardrailNotice } from "@/components/chat/catalog/guardrail-notice";
import { ReasoningPanel } from "@/components/chat/reasoning-panel";
import { ToolError } from "@/components/chat/tool-error";
import { GenerativeExpenseTable } from "@/components/chat/generative-expense-table";
import { groupPartByType, MessagePrimitive, useAuiState } from "@assistant-ui/react";

import type { DynamicToolUIPart } from "ai";
import { useState, type ReactNode } from "react";

import {
  ExpenseConfirmation,
  expenseAmount,
  expenseSummary,
} from "@/components/chat/expense-confirmation";
import { ChatMarkdown } from "@/components/chat/markdown";
import { outputLines, readableArgs, toolStep } from "@/components/chat/tool-steps";
import type { ChatMessage, ExpensePreview } from "@/lib/chat-types";

const MAX_RESULT_LINES = 6;
const groupActivity = groupPartByType({
  "tool-call": ["group-activity"],
  // Approval cards must remain visible even when activity is collapsed.
  "tool-call:add_expense": [],
});

function Reasoning({ text, running }: { text: string; running: boolean }) {
  const [open, setOpen] = useState<boolean>();
  return <ReasoningPanel steps={[{ title: "Reasoning", body: text }]}
    visibleSteps={1} streaming={running} open={open ?? running}
    onOpenChange={setOpen} restingLabel="Thought" />;
}

function ActivityGroup({ children, running, awaitingApproval, failed, indices }: {
  children: ReactNode;
  running: boolean;
  awaitingApproval: boolean;
  failed: boolean;
  indices: readonly number[];
}) {
  const [open, setOpen] = useState<boolean>();
  const parts = useAuiState((state) => state.message.parts);
  const groupFailed = failed || indices.some((index) => {
    const part = parts[index];
    return part?.type === "tool-call" && part.isError === true;
  });
  return <RunActivity
    status={running ? "running" : awaitingApproval ? "requires-action" : groupFailed ? "error" : "complete"}
    statusLabel={running ? "Working on it" : awaitingApproval ? "Approval needed" : groupFailed ? "Some steps failed" : "Finished"}
    open={open ?? (running || awaitingApproval)}
    onOpenChange={setOpen}
    entries={[{ id: "activity", kind: "tool", label: "Working on it", content: <><ActivityTimeline indices={indices} />{children}</> }]}
  />;
}

const isRunning = (p: DynamicToolUIPart) =>
  p.state === "input-streaming" ||
  p.state === "input-available" ||
  (p.state === "approval-responded" && p.approval.approved);

// A tool call that changed data, after the user answered its Confirmation:
// "Added Dinner ₹1,200", "Didn't add Dinner", or why it failed.
function ExpenseLine({ part, expense }: { part: DynamicToolUIPart; expense: ExpensePreview }) {
  const [open, setOpen] = useState(false);
  const running = isRunning(part);
  const failed = part.state === "output-error";
  const denied = part.state === "output-denied" || (part.state === "approval-responded" && !part.approval.approved);
  const unanswered = part.state === "approval-requested";
  const label = failed ? `Couldn't add ${expense.description}` : denied ? `Didn't add ${expense.description}` : unanswered ? `Not answered: ${expense.description}` : `Added ${expense.description}`;
  return <ToolCall label={label} activeLabel={`Adding ${expense.description}…`} query={expenseAmount(expense)} request={expenseSummary(expense)} result={failed ? part.errorText : denied ? "Denied" : unanswered ? "Awaiting a response" : expenseSummary(expense)} running={running} failed={failed || denied} open={open} onOpenChange={setOpen} />;
}

// One tool call as a Trace line (the Tool pattern). Expands to the args it
// was called with and what it found, when there is anything to show.
function ToolLine({ part }: { part: DynamicToolUIPart }) {
  const [open, setOpen] = useState(false);
  const step = toolStep(part.toolName);
  const running = isRunning(part);
  const failed = part.state === "output-error";
  const args = readableArgs(part.input);
  const lines = failed ? [part.errorText] : part.state === "output-available" ? outputLines(part.output) : [];
  if (failed) return <ToolError name={step.done} target={args.join(" · ")} message={part.errorText} retrying={false} />;
  const raw = part.state === "output-available" && typeof part.output === "string" ? part.output : "";
  const rawRows = raw.split("\n").map((line) => line.trim()).filter(Boolean);
  const headers = rawRows[0]?.includes(" | ") ? rawRows[0].split(" | ").map((header) => header.trim()) : [];
  const visible = headers.map((header, index) => ({ header, index })).filter(({ header }) => !/(^|_)id$/i.test(header));
  const rows = headers.length && visible.length ? rawRows.slice(1).map((line) => line.split(" | ")).filter((cells) => cells.length === headers.length).map((cells) => Object.fromEntries(visible.map(({ index }) => [`column${index}`, cells[index]?.trim() ?? ""]))) : [];
  return (
    <div className="space-y-2">
    <ToolCall
      label={failed ? `${step.done} (failed)` : step.done}
      activeLabel={step.active}
      query={args.join(" · ") || part.toolName}
      request={args.join(" · ") || "No arguments"}
      result={lines.slice(0, MAX_RESULT_LINES).join("\n") || (running ? "Running…" : "No results")}
      running={running}
      failed={failed}
      open={open}
      onOpenChange={setOpen}
    />
    {open && part.state === "output-available" && part.toolName === "list_my_expenses" && <GenerativeExpenseTable toolName={part.toolName} output={part.output} />}
    {open && part.state === "output-available" && part.toolName === "get_current_weather" && <GenerativeWeather output={part.output} />}
    {open && part.toolName !== "list_my_expenses" && rows.length > 0 && <DataTable caption="Tool result preview" columns={visible.map(({ header, index }) => ({ key: `column${index}`, label: header.replace(/_/g, " "), sortable: true }))} rows={rows} />}
    </div>
  );
}

// One assistant turn, laid out as: model reasoning (Reasoning pattern), the
// steps it took (Chain of Thought, each step a Tool line), any expense
// waiting for approval (Confirmation), then the answer. `isStreaming` is true
// only for the turn currently arriving; approvals can be answered only on the
// latest turn (`canAnswer`).
export function AssistantMessage({
  message,
  isStreaming,
  canAnswer,
  onApproval,
}: {
  message: ChatMessage;
  isStreaming: boolean;
  canAnswer: boolean;
  onApproval: (approvalId: string, approved: boolean) => void;
}) {
  const parts = message.parts;
  const previews = new Map(
    parts.flatMap((p) =>
      p.type === "data-expense-approval" ? [[p.data.toolCallId, p.data.expense] as const] : []
    )
  );

  return (
    <div className="flex flex-col gap-3">
      <MessagePrimitive.GroupedParts groupBy={groupActivity} indicator="empty">
        {({ part, children }) => {
          switch (part.type) {
            case "group-activity":
              return <ActivityGroup running={isStreaming && part.status.type === "running"}
                awaitingApproval={canAnswer && part.counts.requiresAction > 0}
                failed={part.counts.incomplete > 0} indices={part.indices}>{children}</ActivityGroup>;
            case "reasoning":
              return part.text.trim() ? <Reasoning text={part.text} running={isStreaming && part.status.type === "running"} /> : <></>;
            case "tool-call": {
              const raw = parts.find((candidate): candidate is DynamicToolUIPart => candidate.type === "dynamic-tool" && candidate.toolCallId === part.toolCallId);
              if (!raw) return <></>;
              const expense = previews.get(raw.toolCallId);
              if (expense && raw.state === "approval-requested" && canAnswer) {
                return <ExpenseConfirmation expense={expense} onAnswer={(approved) => onApproval(raw.approval.id, approved)} />;
              }
              return expense ? <ExpenseLine part={raw} expense={expense} /> : <ToolLine part={raw} />;
            }
            case "text":
              return part.text ? (isStreaming && part.status.type === "running"
                ? <StreamingText segments={[{ text: part.text }]} count={part.text.split(" ").length} streaming className="min-h-0 max-w-none whitespace-pre-wrap" />
                : <ChatMarkdown>{part.text}</ChatMarkdown>) : <></>;
            case "indicator":
              return <ThinkingIndicator label="Thinking…" />;
            default:
              return <></>;
          }
        }}
      </MessagePrimitive.GroupedParts>
      {parts.some((part) => part.type === "data-guardrail") && <GuardrailNotice title="Response limited" explanation="The provider reported a safety restriction on this response." policy="provider safety" alternatives={[]} />}
    </div>
  );
}
