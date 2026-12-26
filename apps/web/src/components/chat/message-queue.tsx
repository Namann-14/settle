"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { ListPlus } from "lucide-react";
import { useEffect, useState } from "react";
import type { QueueItemState } from "@assistant-ui/react";
import { MessageQueue } from "./catalog/message-queue";

/** Display pending sends from the runtime's FIFO lane. */
export function ChatMessageQueue({ paused = false, chatId }: { paused?: boolean; chatId: string }) {
  const aui = useAui();
  const queue = useAuiState((state) => state.composer.queue);
  const messages = useAuiState((state) => state.thread.messages);
  const running = useAuiState((state) => state.thread.isRunning);
  const [recovered, setRecovered] = useState<QueueItemState[]>([]);
  const [loaded, setLoaded] = useState(false);
  const storageKey = `settle:chat-queue:${chatId}`;
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(saved)) setRecovered(saved.filter((item) => item && typeof item.id === "string" && Array.isArray(item.parts)));
    } catch { /* Ignore corrupt or unavailable storage. */ }
    setLoaded(true);
  }, [storageKey]);
  useEffect(() => {
    if (!loaded) return;
    try {
      const pending = [...recovered, ...queue];
      if (pending.length) localStorage.setItem(storageKey, JSON.stringify(pending));
      else localStorage.removeItem(storageKey);
    } catch { /* The queue still works for the current session. */ }
  }, [loaded, queue, recovered, storageKey]);
  if (!queue.length && !recovered.length) return null;
  const current = running ? messages.findLast((message) => message.role === "user") : undefined;
  const runningText = current?.content.flatMap((part) => part.type === "text" ? [part.text] : []).join(" ").trim();
  const queued = queue.map((item) => ({
    id: item.id,
    text: item.parts.flatMap((part) => part.type === "text" ? [part.text] : []).join(" ") || "Attachment",
  }));
  return (
    <section aria-label="Queued messages" className="flex flex-col gap-2">
      {recovered.length > 0 && <>
        <MessageQueue queued={recovered.map((item) => ({ id: item.id, text: item.parts.flatMap((part) => part.type === "text" ? [part.text] : []).join(" ") || "Attachment" }))} paused onCancel={(id) => setRecovered((items) => items.filter((item) => item.id !== id))} />
        <p className="text-xs text-muted-foreground">Recovered after leaving this chat. Check these messages before resuming: a message being sent during the interruption may already have been delivered.</p>
        <button type="button" disabled={paused} className="self-start rounded-md border px-2 py-1 text-xs disabled:opacity-50" onClick={() => {
          for (const item of recovered) aui.thread.append({ role: "user", content: item.parts });
          setRecovered([]);
        }}>Resume recovered queue</button>
      </>}
      <MessageQueue running={runningText || undefined} queued={queued} paused={paused} className="max-w-none"
        onCancel={(id) => aui.composer.queueItem({ id }).remove()} />
      {paused && <p className="text-xs text-muted-foreground">Resolve the approval or retry the failed reply to continue.</p>}
    </section>
  );
}

/** Explicitly use the FIFO lane: the default mid-run send may interrupt the run. */
export function ChatQueueButton({ onQueued }: { onQueued: () => void }) {
  const aui = useAui();
  const canQueue = useAuiState((state) => state.thread.isRunning && state.thread.capabilities.queue && state.composer.canSend);
  return (
    <button
      type="button"
      aria-label="Queue message"
      title="Send after the current reply"
      disabled={!canQueue}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted disabled:opacity-50 focus-visible:outline focus-visible:outline-2"
      onClick={() => {
        if (!canQueue) return;
        aui.composer.send({ steer: false });
        onQueued();
      }}
    ><ListPlus className="size-4" /> Queue</button>
  );
}
