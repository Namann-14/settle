import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MessageActions } from "./catalog/message-actions";
import { StreamingText } from "./catalog/streaming-text";
import { MessageDayHeading } from "./message-day-heading";

test("streaming text reveals available words and its active caret", () => {
  const html = renderToStaticMarkup(<StreamingText segments={[{ text: "first second third" }]} count={2} streaming />);
  assert.match(html, /first/);
  assert.match(html, /second/);
  assert.doesNotMatch(html, /third/);
  assert.match(html, /aria-hidden="true"/);
});

test("message actions don't expose operations without real callbacks", () => {
  const html = renderToStaticMarkup(<MessageActions copied={false} reaction={null} regenerating={false} onCopy={() => {}} />);
  assert.match(html, /Copy response/);
  assert.doesNotMatch(html, /Regenerate response|Mark response helpful|More response actions/);
});

test("day headings require real valid timestamps and group by local day", () => {
  assert.equal(renderToStaticMarkup(<MessageDayHeading />), "");
  assert.equal(renderToStaticMarkup(<MessageDayHeading createdAt="invalid" />), "");
  assert.equal(renderToStaticMarkup(<MessageDayHeading createdAt="2026-12-11T12:00:00Z" previousCreatedAt="2026-12-11T12:00:00Z" />), "");
  assert.match(renderToStaticMarkup(<MessageDayHeading createdAt="2026-12-11T12:00:00Z" />), /2026/);
});
