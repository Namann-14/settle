import assert from "node:assert/strict";
import test from "node:test";
import { conversationTurns } from "./conversation-turns";
import type { ChatMessage } from "@/lib/chat-types";

const message = (id: string, role: "user" | "assistant", text: string): ChatMessage => ({
  id, role, parts: [{ type: "text", text }],
});

test("maps messages into user turns without inventing assistant replies", () => {
  assert.deepEqual(conversationTurns([
    message("initial", "assistant", "ignored"),
    message("u1", "user", "First question"),
    message("a1", "assistant", "First response"),
    message("a2", "assistant", "Continuation"),
    message("u2", "user", "Second question"),
  ]), [
    { id: "u1", title: "First question", preview: "First response Continuation", messageIds: ["u1", "a1", "a2"] },
    { id: "u2", title: "Second question", messageIds: ["u2"] },
  ]);
});
