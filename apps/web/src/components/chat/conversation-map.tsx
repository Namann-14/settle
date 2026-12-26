"use client";

import { useEffect, useMemo, useState, type RefObject } from "react";
import { ConversationMap } from "./catalog/conversation-map";
import { conversationTurns } from "./conversation-turns";
import type { ChatMessage } from "@/lib/chat-types";

/** The rail observes and scrolls the same viewport that renders the messages. */
export function ChatConversationMap({ messages, viewportRef }: {
  messages: ChatMessage[];
  viewportRef: RefObject<HTMLDivElement | null>;
}) {
  const turns = useMemo(() => conversationTurns(messages), [messages]);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string>();

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !turns.length || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<string>();
    const turnByMessage = new Map(turns.flatMap((turn) => turn.messageIds.map((id) => [id, turn.id] as const)));
    const nodes = Array.from(viewport.querySelectorAll<HTMLElement>("[data-message-id]"));
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).dataset.messageId;
        if (!id) continue;
        if (entry.isIntersecting) visible.add(id); else visible.delete(id);
      }
      const inView = turns.filter((turn) => turn.messageIds.some((id) => visible.has(id))).map((turn) => turn.id);
      setVisibleIds(inView);
      const first = nodes.find((node) => node.dataset.messageId && visible.has(node.dataset.messageId));
      if (first?.dataset.messageId) setActiveId(turnByMessage.get(first.dataset.messageId));
    }, { root: viewport, threshold: 0 });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [turns, viewportRef]);

  if (!turns.length) return null;
  return <ConversationMap
    className="absolute right-1 top-0 z-10 hidden h-full sm:flex"
    side="left"
    entries={turns}
    activeId={activeId}
    visibleIds={visibleIds}
    onSelect={(id) => {
      const viewport = viewportRef.current;
      const node = Array.from(viewport?.querySelectorAll<HTMLElement>("[data-message-id]") ?? []).find((element) => element.dataset.messageId === id);
      node?.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveId(id);
    }}
  />;
}
