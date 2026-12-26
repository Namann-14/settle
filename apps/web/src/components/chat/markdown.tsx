"use client";

import { StreamdownTextPrimitive } from "@assistant-ui/react-streamdown";
import { cjk } from "@streamdown/cjk";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";
import { cn } from "@settle/ui/lib/utils";

// This component must be rendered in an assistant-ui message-part scope.
// The primitive reads the live part directly, including its streaming status;
// children is kept for the existing call sites' text-part type checks.
export function ChatMarkdown({ className }: { children: string; className?: string }) {
  return <StreamdownTextPrimitive
    className={cn("size-full [&>*:first-child]:mt-0 [&>*:last-child]:mb-0", className)}
    plugins={{ cjk, code, math, mermaid }}
    defer
  />;
}
