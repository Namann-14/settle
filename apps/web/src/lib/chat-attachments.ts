import type { ChatMessage } from "@/lib/chat-types";

/** Convert the newest user message to the text-only AI service's format. */
export function lastUserText(messages: ChatMessage[]): string {
  const last = messages.findLast((message) => message.role === "user");
  const text = (last?.parts ?? []).flatMap((part) => part.type === "text" ? [part.text] : []).join("").trim();
  const files = (last?.parts ?? []).filter((part) => part.type === "file");
  if (files.length > 1) throw new Error("Attach one text file at a time.");
  const attachments = files.map((file) => {
    const supported = ["text/plain", "text/markdown", "text/csv", "application/json"];
    if (!supported.includes(file.mediaType)) throw new Error("Only text, Markdown, CSV and JSON files are supported.");
    const match = /^data:([^;,]+);base64,([A-Za-z0-9+/]*={0,2})$/.exec(file.url);
    if (!match || match[1] !== file.mediaType) throw new Error("The attachment could not be read.");
    const bytes = Buffer.from(match[2]!, "base64");
    if (bytes.length > 3000) throw new Error("The attachment must be 3,000 bytes or smaller.");
    let content: string;
    try {
      content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new Error("The attachment must be valid UTF-8 text.");
    }
    const name = (file.filename || "attachment").replace(/[\r\n<>"&]/g, " ").slice(0, 100);
    return `<attachment name="${name}">\n${content.replace(/<\/attachment/gi, "&lt;/attachment")}\n</attachment>`;
  });
  const combined = [text, ...attachments].filter(Boolean).join("\n\n");
  if (combined.length > 4000) throw new Error("The message and attachment together must be 4,000 characters or fewer.");
  return combined;
}
