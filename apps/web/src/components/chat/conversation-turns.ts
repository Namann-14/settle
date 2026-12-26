import type { ChatMessage } from "@/lib/chat-types";

export type ConversationTurn = { id: string; title: string; preview?: string; messageIds: string[] };

/** Build one entry per user turn using only content from the actual thread. */
export function conversationTurns(messages: ChatMessage[]): ConversationTurn[] {
  const turns: ConversationTurn[] = [];
  for (const message of messages) {
    const text = message.parts.flatMap((part) => part.type === "text" ? [part.text] : []).join(" ").trim();
    if (message.role === "user") {
      turns.push({ id: message.id, title: text || "Attachment", messageIds: [message.id] });
    } else if (message.role === "assistant" && turns.length) {
      const turn = turns[turns.length - 1]!;
      turn.messageIds.push(message.id);
      if (text) turn.preview = [turn.preview, text].filter(Boolean).join(" ");
    }
  }
  return turns;
}
