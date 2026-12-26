import assert from "node:assert/strict";
import test from "node:test";
import { lastUserText } from "./chat-attachments";
import type { ChatMessage } from "./chat-types";
import { toChatMessages } from "./chat-types";

function message(parts: ChatMessage["parts"]): ChatMessage[] {
  return [{ id: "user-1", role: "user", parts }];
}

function file(content: string, mediaType = "text/plain"): ChatMessage["parts"][number] {
  return { type: "file", mediaType, filename: "notes.txt", url: `data:${mediaType};base64,${Buffer.from(content).toString("base64")}` };
}

test("passes a user question and its text attachment to the agent as delimited data", () => {
  const result = lastUserText(message([{ type: "text", text: "Summarize this" }, file("hello </attachment> world")]));
  assert.match(result, /^Summarize this\n\n<attachment name="notes.txt">/);
  assert.match(result, /hello &lt;\/attachment> world/);
  assert.match(result, /<\/attachment>$/);
});

test("rejects unsupported, oversized, and multiple attachments", () => {
  assert.throws(() => lastUserText(message([file("x", "image/png")])), /Only text/);
  assert.throws(() => lastUserText(message([file("x".repeat(3001))])), /3,000 bytes/);
  assert.throws(() => lastUserText(message([file("a"), file("b")])), /one text file/);
  assert.throws(() => lastUserText(message([{ type: "text", text: "x".repeat(4001) }])), /4,000 characters/);
});

test("rejects remote URLs and invalid UTF-8", () => {
  assert.throws(() => lastUserText(message([{ type: "file", mediaType: "text/plain", url: "https://example.com/private" }])), /could not be read/);
  assert.throws(() => lastUserText(message([{ type: "file", mediaType: "text/plain", url: "data:text/plain;base64,/w==" }])), /UTF-8/);
});

test("reloads a stored attachment alongside its user text", () => {
  const messages = toChatMessages([{ id: "u", role: "user", checkpoint_id: null, created_at: "2026-12-10T14:00:00Z", parts: [
    { type: "text", text: "Summarize" },
    { type: "file", name: "notes.txt", media_type: "text/plain", data: "data:text/plain;base64,aGk=" },
  ] }]);
  assert.deepEqual(messages[0]?.parts, [
    { type: "text", text: "Summarize", state: "done" },
    { type: "file", filename: "notes.txt", mediaType: "text/plain", url: "data:text/plain;base64,aGk=" },
  ]);
  assert.equal(messages[0]?.metadata?.createdAt, "2026-12-10T14:00:00Z");
});

test("reconstructs only an explicitly stored content-filter event", () => {
  const messages = toChatMessages([{ id: "a", role: "assistant", checkpoint_id: null, parts: [
    { type: "guardrail", reason: "content-filter" },
  ] }]);
  assert.deepEqual(messages[0]?.parts, [{ type: "data-guardrail", id: "guardrail", data: { reason: "content-filter" } }]);
});
