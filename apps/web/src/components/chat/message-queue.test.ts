import assert from "node:assert/strict";
import test from "node:test";
import { createMessageQueue, type AppendMessage } from "@assistant-ui/core";

const message = (text: string): AppendMessage => ({
  role: "user", content: [{ type: "text", text }], createdAt: new Date(),
  attachments: [], metadata: { custom: {} }, parentId: null, sourceId: null, runConfig: undefined,
});

test("queued follow-ups do not interrupt the current run and dispatch in order", () => {
  const sent: string[] = [];
  let cancelled = 0;
  const queue = createMessageQueue({
    run: (item) => { sent.push(item.content[0]?.type === "text" ? item.content[0].text : ""); queue.notifyBusy(); },
    cancel: () => { cancelled++; },
  });
  queue.notifyBusy();
  queue.adapter.enqueue(message("first"));
  queue.adapter.enqueue(message("second"));
  assert.deepEqual(sent, []);
  assert.equal(cancelled, 0);
  queue.notifyIdle();
  assert.deepEqual(sent, ["first"]);
  queue.notifyIdle();
  assert.deepEqual(sent, ["first", "second"]);
  assert.equal(cancelled, 0);
});

test("holding for an approval prevents dispatch and removal cancels a queued item", () => {
  const sent: string[] = [];
  const queue = createMessageQueue({ run: (item) => { sent.push(item.content[0]?.type === "text" ? item.content[0].text : ""); } });
  queue.notifyBusy();
  queue.adapter.enqueue(message("remove me"));
  queue.adapter.enqueue(message("keep me"));
  queue.adapter.remove(queue.adapter.items[0]!.id);
  queue.hold();
  queue.notifyIdle();
  assert.deepEqual(sent, []);
  queue.release();
  assert.deepEqual(sent, ["keep me"]);
});
