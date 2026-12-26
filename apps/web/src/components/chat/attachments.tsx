"use client";

import { AttachmentPrimitive, ComposerPrimitive, MessagePrimitive, useAui, useAuiState, type AttachmentAdapter } from "@assistant-ui/react";
import { FileText, Paperclip, X } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

const MAX_TEXT_FILE_BYTES = 3000;
const TEXT_TYPES = new Set(["text/plain", "text/markdown", "text/csv", "application/json"]);
const TEXT_EXTENSIONS: Record<string, string> = {
  txt: "text/plain", md: "text/markdown", markdown: "text/markdown", csv: "text/csv", json: "application/json",
};

function contentType(file: File): string | undefined {
  if (TEXT_TYPES.has(file.type)) return file.type;
  // Browsers may leave a recognized text file's MIME type blank.
  if (!file.type) return TEXT_EXTENSIONS[file.name.split(".").at(-1)?.toLowerCase() ?? ""];
  return undefined;
}

/** The server currently accepts one small UTF-8 text attachment per turn. */
export const textFileAttachmentAdapter: AttachmentAdapter = {
  accept: ".txt,.md,.markdown,.csv,.json,text/plain,text/markdown,text/csv,application/json",
  async add({ file }) {
    const mime = contentType(file);
    if (!mime) throw new Error("Choose a TXT, Markdown, CSV, or JSON file.");
    if (file.size > MAX_TEXT_FILE_BYTES) throw new Error("The file must be 3,000 bytes or smaller.");
    try { new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()); }
    catch { throw new Error("Choose a file encoded as UTF-8 text."); }
    return {
      id: crypto.randomUUID(), type: "file", name: file.name, file,
      contentType: mime, status: { type: "requires-action", reason: "composer-send" },
    };
  },
  async send(attachment, options) {
    if (options?.signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    const bytes = new Uint8Array(await attachment.file.arrayBuffer());
    // Validate UTF-8 before sending; replacement characters can alter financial data.
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (options?.signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    const mime = attachment.contentType ?? "text/plain";
    return {
      ...attachment, status: { type: "complete" },
      content: [{ type: "file", filename: attachment.name, mimeType: mime, data: `data:${mime};base64,${btoa(binary)}` }],
    };
  },
  async remove() {},
};

function AttachmentTile({ removable }: { removable: boolean }) {
  const name = useAuiState((state) => state.attachment.name);
  const status = useAuiState((state) => state.attachment.status);
  return <AttachmentPrimitive.Root className="flex max-w-full items-center gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs">
    <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    <span className="min-w-0 truncate"><AttachmentPrimitive.Name /></span>
    {status.type === "incomplete" && <span role="alert" className="text-destructive">{status.message || "Unable to attach"}</span>}
    {status.type === "running" && <span>Preparing…</span>}
    {removable && <AttachmentPrimitive.Remove aria-label={`Remove ${name}`} className="rounded p-1 hover:bg-muted focus-visible:outline focus-visible:outline-2"><X className="size-3.5" /></AttachmentPrimitive.Remove>}
  </AttachmentPrimitive.Root>;
}

/** Place inside ComposerPrimitive.Root. Only one attachment is allowed. */
export function ChatAttachmentPicker({ busy }: { busy: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const aui = useAui();
  const count = useAuiState((state) => state.composer.attachments.length);
  const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || busy || pending || count) return;
    setPending(true);
    try {
      await aui.composer.addAttachment(file);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't attach that file.");
    } finally { setPending(false); }
  };
  return <>
    <input ref={inputRef} type="file" accept={textFileAttachmentAdapter.accept} onChange={onChange} className="sr-only" tabIndex={-1} aria-hidden />
    <button type="button" onClick={() => inputRef.current?.click()} disabled={busy || pending || count > 0} aria-label="Attach a text file" title="Attach one text file up to 3,000 bytes" className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted disabled:opacity-50 focus-visible:outline focus-visible:outline-2">
      <Paperclip className="size-4" aria-hidden />
    </button>
    <span className="sr-only">One TXT, Markdown, CSV, or JSON file, up to 3,000 bytes.</span>
  </>;
}

export function ChatComposerAttachments() {
  return <div className="flex flex-wrap gap-2 px-3 pt-2 empty:hidden"><ComposerPrimitive.Attachments>{() => <AttachmentTile removable />}</ComposerPrimitive.Attachments></div>;
}

export function ChatMessageAttachments() {
  return <div className="flex flex-wrap gap-2 empty:hidden"><MessagePrimitive.Attachments>{() => <AttachmentTile removable={false} />}</MessagePrimitive.Attachments></div>;
}
