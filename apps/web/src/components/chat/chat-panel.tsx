"use client";

import { useChat } from "@ai-sdk/react";
import { useAISDKRuntime } from "@assistant-ui/ai-sdk";
import { AssistantRuntimeProvider, ComposerPrimitive, MessagePrimitive, ThreadPrimitive } from "@assistant-ui/react";
import { useQueryClient } from "@tanstack/react-query";
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithApprovalResponses } from "ai";
import { ArrowDown, Bookmark, Search, SquarePen } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@settle/ui/components/button";
import { Marker, MarkerContent, MarkerIcon } from "@settle/ui/components/marker";
import { Composer, ComposerBar, ComposerToolbar, ComposerActions, ComposerSend } from "@/components/chat/catalog/composer";
import { Tooltip, TooltipContent, TooltipTrigger } from "@settle/ui/components/tooltip";
import { AssistantMessage } from "@/components/chat/assistant-message";
import { ErrorState } from "@/components/error-state";
import { DraftRestore } from "@/components/draft-restore";
import { ConversationSearch, type SearchHit } from "@/components/conversation-search";
import { CheckpointHistory } from "@/components/checkpoint-history";
import { Suggestions } from "@/components/suggestions";
import { ThinkingIndicator } from "@/components/thinking-indicator";
import { ChatMarkdown } from "@/components/chat/markdown";
import { MessageReadAloud } from "@/components/chat/read-aloud";
import { ChatAttachmentPicker, ChatComposerAttachments, ChatMessageAttachments, textFileAttachmentAdapter } from "@/components/chat/attachments";
import { ChatCommandPalette, ChatPromptLibrary } from "@/components/chat/composer-tools";
import { ChatSlashCommands } from "@/components/chat/slash-commands";
import { ChatDictation } from "@/components/chat/dictation";
import { ChatConversationMap } from "@/components/chat/conversation-map";
import { MessageTiming } from "@/components/chat/catalog/message-timing";
import { ChatMessageQueue, ChatQueueButton } from "@/components/chat/message-queue";
import { ChatTokenUsage } from "@/components/chat/token-usage";
import { MessageFeedback } from "@/components/chat/message-feedback";
import { EditQuestion } from "@/components/chat/edit-question";
import { MessageDayHeading } from "@/components/chat/message-day-heading";
import { SelectedMessageActions } from "@/components/chat/selected-message-actions";
import { CHAT_SUGGESTIONS } from "@/components/chat/suggestions";
import { useChatShortcuts } from "@/components/chat/use-chat-shortcuts";
import { buttonClass } from "@/components/dashboard/panel";
import { invalidateBalances } from "@/hooks/mutations/invalidate";
import { CHAT_THREADS_KEY, useChatThreads, useRestoreChatCheckpoint } from "@/hooks/useChatThreads";
import type { ChatMessage } from "@/lib/chat-types";
import { cn } from "@settle/ui/lib/utils";

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded-md border border-border bg-muted px-1 font-sans text-micro">{children}</kbd>
  );
}

// "⌘" on Apple platforms, "Ctrl" elsewhere. Read after mount so the server
// render (which can't know the platform) and hydration agree.
function useModKey() {
  const [modKey, setModKey] = useState("Ctrl");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.userAgent)) setModKey("⌘");
  }, []);
  return modKey;
}

// Drop ?q once it's been sent, so a refresh doesn't ask it again.
// replaceState rather than router navigation, so the stream isn't disturbed.
function clearPromptParam() {
  if (window.location.search) {
    window.history.replaceState(null, "", window.location.pathname);
  }
}

export function ChatPanel({
  chatId,
  initialMessages,
  initialPrompt,
  className,
}: {
  // Also the ai service's thread id, so chat memory and history follow it.
  chatId: string;
  initialMessages?: ChatMessage[];
  initialPrompt?: string;
  className?: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [savedDraft, setSavedDraft] = useState<{ text: string; savedAt: number } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchIndex, setSearchIndex] = useState(0);
  const [checkpointsOpen, setCheckpointsOpen] = useState(false);
  const [liveCreatedAt, setLiveCreatedAt] = useState<Record<string, string>>({});
  const initialMessageIds = useRef(new Set(initialMessages?.map((message) => message.id) ?? []));
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const { data: threads } = useChatThreads();
  const title = threads?.find((t) => t.id === chatId)?.title ?? "New chat";
  const restore = useRestoreChatCheckpoint(chatId);
  const chat = useChat<ChatMessage>({
    id: chatId,
    messages: initialMessages,
    transport: new DefaultChatTransport({ api: "/api/chat" }),
    // Once every approval in the paused turn is answered, send them; the
    // route turns that into a resume of the same turn.
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
    onFinish: ({ message }) => {
      // The turn is saved and the thread's title/recency changed.
      queryClient.invalidateQueries({ queryKey: CHAT_THREADS_KEY });
      const addedExpense = message.parts.some(
        (p) => p.type === "dynamic-tool" && p.toolName === "add_expense" && p.state === "output-available"
      );
      if (addedExpense) invalidateBalances(queryClient);
    },
  });
  const queuePaused = chat.status === "error" || Boolean(chat.messages.at(-1)?.parts.some((part) => part.type === "dynamic-tool" && (part.state === "approval-requested" || part.state === "approval-responded")));
  const runtime = useAISDKRuntime(chat, {
    joinStrategy: "none",
    adapters: { attachments: textFileAttachmentAdapter },
    unstable_enableMessageQueue: true,
    isSendDisabled: queuePaused,
  });
  const { messages, setMessages, sendMessage, regenerate, addToolApprovalResponse, status, stop, error } = chat;
  useEffect(() => {
    setLiveCreatedAt((previous) => {
      const missing = messages.filter((message) => !message.metadata?.createdAt && !initialMessageIds.current.has(message.id) && !previous[message.id]);
      if (!missing.length) return previous;
      const next = { ...previous };
      const createdAt = new Date().toISOString();
      for (const message of missing) next[message.id] = createdAt;
      return next;
    });
  }, [messages]);
  const draftKey = `settle:chat-draft:${chatId}`;
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      const saved = raw ? JSON.parse(raw) : null;
      if (saved && typeof saved.text === "string" && saved.text.trim() && typeof saved.savedAt === "number") {
        setSavedDraft(saved);
      }
    } catch {
      // Storage may be unavailable or contain an older, invalid value.
    }
  }, [draftKey]);
  const saveDraft = (text: string) => {
    setInput(text);
    try {
      if (text.trim()) localStorage.setItem(draftKey, JSON.stringify({ text, savedAt: Date.now() }));
      else localStorage.removeItem(draftKey);
    } catch {
      // The composer still works when storage is unavailable.
    }
  };
  const updateInput = (text: string) => {
    saveDraft(text);
    runtime.thread.composer.setText(text);
  };

  // Prompts handed over by ?q= (home composer, search palette).
  // Sent a tick later and cancelled on cleanup: under StrictMode the first
  // mount is torn down straight away, and useChat's cleanup calls
  // chat.stop(), which aborted a send made synchronously here before its
  // request went out. The ref then stops the remount from sending twice.
  const sentInitial = useRef(false);
  useEffect(() => {
    let branchPrompt: { text: string; files: Extract<ChatMessage["parts"][number], { type: "file" }>[] } | null = null;
    try { const raw = sessionStorage.getItem(`settle:branch-prompt:${chatId}`); if (raw) branchPrompt = JSON.parse(raw); } catch {}
    const prompt = branchPrompt?.text || initialPrompt;
    if (!prompt || sentInitial.current) return;
    const timer = setTimeout(() => {
      sentInitial.current = true;
      if (branchPrompt) sessionStorage.removeItem(`settle:branch-prompt:${chatId}`);
      sendMessage({ text: prompt, ...(branchPrompt?.files?.length ? { files: branchPrompt.files } : {}) });
      clearPromptParam();
    }, 0);
    return () => clearTimeout(timer);
  }, [chatId, initialPrompt, sendMessage]);

  const busy = status === "submitted" || status === "streaming";
  const modKey = useModKey();

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    sendMessage({ text: trimmed });
  };

  const formRef = useRef<HTMLFormElement>(null);
  // The send button turns into stop while a reply is running.
  const handleSubmit = (_e: FormEvent<HTMLFormElement>) => saveDraft("");

  // The ai service deletes the expenses later turns added and drops those
  // turns from the history; the next request sends this turn's checkpointId,
  // which makes the graph fork from it too.
  const restoreTo = async (index: number) => {
    const checkpointId = messages[index]?.metadata?.checkpointId;
    if (busy || !checkpointId || restore.isPending) return;
    try {
      const { removed_expenses } = await restore.mutateAsync(checkpointId);
      setMessages(messages.slice(0, index + 1));
      if (removed_expenses > 0) {
        toast.success(
          `Restored. Removed ${removed_expenses} ${removed_expenses === 1 ? "expense" : "expenses"} added after this point.`
        );
      }
    } catch {
      toast.error("Couldn't restore that checkpoint. Please try again.");
    }
  };

  const answerApproval = (id: string, approved: boolean) => {
    if (busy) return;
    addToolApprovalResponse({ id, approved });
  };

  // Retrying a reply re-runs it from the turn before, so the ai service
  // forks from that turn's checkpoint (and rolls back any expense the
  // retried reply added). The first reply has no earlier checkpoint.
  const canRetry = (index: number) =>
    Boolean(messages.slice(0, index).findLast((m) => m.role === "assistant")?.metadata?.checkpointId);

  const focusInput = () => textareaRef.current?.focus();

  // New chats start from the dashboard home composer.
  const newChat = () => router.push("/dashboard");

  const copyLastResponse = async () => {
    const last = messages.findLast((m) => m.role === "assistant");
    const text = last?.parts
      .flatMap((p) => (p.type === "text" ? [p.text] : []))
      .join("\n\n")
      .trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied last response");
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  };

  useChatShortcuts({ busy, stop, focusInput, newChat, copyLastResponse });

  // ↑ in an empty box recalls the last question to edit and resend.
  // Enter sends, Shift+Enter is a new line (not mid IME composition).
  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!busy) formRef.current?.requestSubmit();
      return;
    }
    if (e.key !== "ArrowUp" || input !== "") return;
    const lastQuestion = messages
      .findLast((m) => m.role === "user")
      ?.parts.flatMap((p) => (p.type === "text" ? [p.text] : []))
      .join("");
    if (!lastQuestion) return;
    e.preventDefault();
    updateInput(lastQuestion);
  };

  const lastMessage = messages.at(-1);
  const followUps =
    !busy && lastMessage?.role === "assistant"
      ? lastMessage.parts.flatMap((p) => (p.type === "data-suggestions" ? p.data : []))
      : [];
  const searchHits: SearchHit[] = [];
  if (searchQuery.trim()) {
    const query = searchQuery.toLocaleLowerCase();
    messages.forEach((message, messageIndex) => {
      const text = message.parts.flatMap((part) => part.type === "text" ? [part.text] : []).join(" ");
      const source = text.toLocaleLowerCase();
      let from = 0;
      let match: number;
      while ((match = source.indexOf(query, from)) >= 0) {
        searchHits.push({ id: `${message.id}:${match}`, before: text.slice(Math.max(0, match - 24), match), match: text.slice(match, match + query.length), after: text.slice(match + query.length, match + query.length + 24), position: messageIndex / Math.max(1, messages.length - 1) * 100 });
        from = match + query.length;
      }
    });
  }
  const checkpoints = messages.flatMap((message, index) => message.role === "assistant" && message.metadata?.checkpointId
    ? [{ id: message.metadata.checkpointId, label: message.parts.flatMap((part) => part.type === "text" ? [part.text] : []).join(" ").slice(0, 70) || `Reply ${index + 1}` }]
    : []);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
    <ThreadPrimitive.Root className={cn("flex min-h-0 flex-col", className)}>
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate text-sm font-semibold">{title}</h1>
          <p className="text-xs text-muted-foreground">Settle AI</p>
        </div>
        <div className="flex gap-2">
        <button type="button" aria-label="Find in conversation" onClick={() => setSearchOpen((value) => !value)} className={buttonClass({ variant: "secondary", size: "sm" })}><Search /></button>
        {checkpoints.length > 0 && <button type="button" onClick={() => setCheckpointsOpen((value) => !value)} className={buttonClass({ variant: "secondary", size: "sm" })}><Bookmark /> Checkpoints</button>}
        <button
          type="button"
          onClick={newChat}
          disabled={messages.length === 0}
          title={`New chat (${modKey}+Shift+O)`}
          className={buttonClass({ variant: "secondary", size: "sm" })}
        >
          <SquarePen />
          New chat
        </button>
        </div>
      </header>

      {searchOpen && <ConversationSearch className="mx-auto mt-3 max-w-3xl" query={searchQuery} hits={searchHits} activeIndex={searchIndex} onQueryChange={(value) => { setSearchQuery(value); setSearchIndex(0); }} onStep={(delta) => {
        if (!searchHits.length) return;
        const next = (searchIndex + delta + searchHits.length) % searchHits.length;
        setSearchIndex(next);
        const id = searchHits[next]!.id.slice(0, searchHits[next]!.id.lastIndexOf(":"));
        document.querySelector(`[data-message-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      }} />}
      {checkpointsOpen && checkpoints.length > 0 && <div className="mx-auto mt-3 w-full max-w-3xl"><p className="mb-2 text-xs text-muted-foreground">Restoring removes later replies and expenses added after that point.</p><CheckpointHistory className="max-w-none" checkpoints={checkpoints} currentId={checkpoints.at(-1)!.id} onRestore={busy || restore.isPending ? undefined : (id) => { const index = messages.findIndex((message) => message.metadata?.checkpointId === id); if (index >= 0) void restoreTo(index); }} /></div>}

      <div className="relative min-h-0 flex-1">
          <ThreadPrimitive.Viewport ref={viewportRef} className="h-full overflow-y-auto">
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-6 px-1 py-6">
              {messages.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
                  <h2 className="text-sm font-semibold">Ask Settle AI</h2>
                  <p className="max-w-sm text-meta text-muted-foreground">
                    Questions about your balances, groups, expenses and settlements. Pick one below
                    or type your own.
                  </p>
                </div>
              ) : (
                <ThreadPrimitive.Messages>{({ message: runtimeMessage }) => {
                  const index = messages.findIndex((item) => item.id === runtimeMessage.id);
                  if (index < 0) return null;
                  const message = messages[index]!;
                  const isLast = index === messages.length - 1;
                  const isUser = message.role === "user";
                  const replyText = message.parts
                    .flatMap((p) => (p.type === "text" ? [p.text] : []))
                    .join("\n\n")
                    .trim();
                  const settled = !busy || !isLast;
                  return (
                    <MessagePrimitive.Root
                      data-message-id={message.id}
                      className="flex flex-col gap-3"
                    >
                      <MessageDayHeading createdAt={message.metadata?.createdAt ?? liveCreatedAt[message.id]} previousCreatedAt={messages[index - 1]?.metadata?.createdAt ?? (messages[index - 1] ? liveCreatedAt[messages[index - 1]!.id] : undefined)} />
                      <div className={cn("group/message relative flex w-full min-w-0 gap-1.5", isUser && "flex-row-reverse")}>
                        <div className={cn("flex w-full min-w-0 flex-col gap-2 text-sm leading-6 wrap-break-word", isUser && "items-end")}>
                          {isUser ? (
                            <div className="max-w-full rounded-2xl bg-muted px-4 py-2.5 text-sm leading-6 sm:max-w-[85%]">
                              <MessagePrimitive.Parts>{({ part }) => part.type === "text" ? <ChatMarkdown>{part.text}</ChatMarkdown> : null}</MessagePrimitive.Parts>
                              <ChatMessageAttachments />
                            </div>
                          ) : (
                            <div className="w-full max-w-full sm:max-w-[85%]">
                              <AssistantMessage
                                message={message}
                                isStreaming={isLast && status === "streaming"}
                                canAnswer={isLast && !busy}
                                onApproval={answerApproval}
                              />
                            </div>
                          )}
                          {settled && (isUser || replyText) && (
                            <div
                              className={cn(
                                "flex max-w-full items-center px-2.5 text-xs text-muted-foreground transition-opacity duration-150 [@media(hover:none)]:opacity-100",
                                !isLast && "opacity-0 group-hover/message:opacity-100 focus-within:opacity-100"
                              )}
                            >
                              {isUser ? (
                                <EditQuestion text={message.parts.flatMap((part) => part.type === "text" ? [part.text] : []).join("")} disabled={busy} discardedReplies={messages.slice(index + 1).filter((item) => item.role === "assistant").length} onInsert={async (text) => {
                                  try {
                                    const response = await fetch(`/api/chat/threads/${encodeURIComponent(chatId)}/branch`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messageIndex: messages.slice(0, index).filter((item) => item.role === "user").length, originalText: message.parts.flatMap((part) => part.type === "text" ? [part.text] : []).join("") }) });
                                    const result = await response.json();
                                    if (!response.ok) throw new Error(result.message || "Could not create a branch");
                                    sessionStorage.setItem(`settle:branch-prompt:${result.id}`, JSON.stringify({ text, files: message.parts.filter((part) => part.type === "file") }));
                                    router.push(`/dashboard/chat/${encodeURIComponent(result.id)}`);
                                  } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create a branch"); }
                                }} />
                              ) : (
                                <>
                                  <SelectedMessageActions text={replyText} onRegenerate={isLast && canRetry(index) ? () => regenerate({ messageId: message.id }) : undefined} />
                                  <MessageReadAloud text={replyText} />
                                  <MessageTiming />
                                  {message.metadata?.checkpointId && <MessageFeedback chatId={chatId} checkpointId={message.metadata.checkpointId} />}
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      {!isUser && message.metadata?.checkpointId && !isLast && (
                        <Marker variant="separator">
                          <MarkerContent className="inline-flex items-center gap-2">
                            <MarkerIcon>
                              <Bookmark />
                            </MarkerIcon>
                            Checkpoint
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    onClick={() => restoreTo(index)}
                                    disabled={busy || restore.isPending}
                                  />
                                }
                              >
                                Restore
                              </TooltipTrigger>
                              <TooltipContent side="bottom">
                                Remove everything after this reply, including expenses it added
                                later, and continue from here
                              </TooltipContent>
                            </Tooltip>
                          </MarkerContent>
                        </Marker>
                      )}
                    </MessagePrimitive.Root>
                  );
                }}</ThreadPrimitive.Messages>
              )}
              {status === "submitted" && (
                <ThinkingIndicator label="Thinking…" />
              )}
              {error && (
                <ErrorState title="That didn't go through" detail="Please try again." retrying={busy} onRetry={() => regenerate()} />
              )}
            </div>
          <ThreadPrimitive.ScrollToBottom className="sticky bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-border bg-card p-2 shadow-none hover:bg-muted disabled:hidden" aria-label="Scroll to latest message">
            <ArrowDown className="size-4" />
          </ThreadPrimitive.ScrollToBottom>
          </ThreadPrimitive.Viewport>
          <ChatConversationMap messages={messages} viewportRef={viewportRef} />
      </div>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 pt-2">
        <ChatMessageQueue key={chatId} paused={queuePaused} chatId={chatId} />
        {savedDraft && !input && (
          <DraftRestore
            draft={savedDraft.text}
            savedAt={new Date(savedDraft.savedAt).toLocaleString()}
            onRestore={() => { updateInput(savedDraft.text); setSavedDraft(null); focusInput(); }}
            onDiscard={() => { try { localStorage.removeItem(draftKey); } catch {} setSavedDraft(null); }}
          />
        )}
        {(messages.length === 0 || followUps.length > 0) && (
          <Suggestions suggestions={messages.length === 0 ? CHAT_SUGGESTIONS : followUps} selectedSuggestion={null} cycle={messages.length} onSuggestion={send} className="max-w-none justify-start" />
        )}
        <ChatSlashCommands value={input} onInsert={(text) => { updateInput(text); focusInput(); }}>
        <Composer className="max-w-none">
        <ComposerPrimitive.Root ref={formRef} onSubmit={handleSubmit}>
          <ComposerBar className="rounded-2xl border-border bg-card shadow-none">
            <ChatComposerAttachments />
            <ComposerPrimitive.Input
              ref={textareaRef}
              value={input}
              onChange={(e) => { setSavedDraft(null); saveDraft(e.currentTarget.value); }}
              onKeyDown={handleTextareaKeyDown}
              placeholder="Ask about your balances, spending, groups…"
              aria-label="Message Settle AI"
              className="max-h-48 min-h-14 w-full flex-1 resize-none border-0 bg-transparent p-3 text-sm leading-6 outline-none"
              autoFocus
              addAttachmentOnPaste={false}
            />
            <ComposerToolbar>
            <ComposerActions className="w-full flex-wrap">
              <ChatAttachmentPicker busy={queuePaused} />
              <ChatDictation disabled={busy} onTranscript={(text) => { updateInput([input.trimEnd(), text].filter(Boolean).join(" ")); focusInput(); }} />
              <ChatPromptLibrary chatId={chatId} currentText={input} onInsert={(text) => { updateInput(text); focusInput(); }} />
              <ChatCommandPalette actions={[
                { id: "new-chat", label: "New chat", group: "Chat", keys: [], run: newChat },
                { id: "focus", label: "Focus composer", group: "Chat", keys: [], run: focusInput },
                { id: "search", label: "Find in conversation", group: "Conversation", keys: [], run: () => setSearchOpen(true) },
                { id: "checkpoints", label: "Show checkpoints", group: "Conversation", keys: [], run: () => setCheckpointsOpen(true) },
              ]} />
              <ChatTokenUsage messages={messages} />
              {busy && <ChatQueueButton onQueued={() => saveDraft("")} />}
              {busy ? <ComposerPrimitive.Cancel render={<ComposerSend
                streaming idle={false} aria-label="Stop" className="ml-auto"
              />} /> : <ComposerPrimitive.Send render={<ComposerSend
                streaming={false} idle={!input.trim()}
                onClick={() => saveDraft("")}
                disabled={!input.trim()}
                aria-label="Send"
                className="ml-auto"
              />} />}
            </ComposerActions>
            </ComposerToolbar>
          </ComposerBar>
        </ComposerPrimitive.Root>
        </Composer>
        </ChatSlashCommands>
        <p className="hidden text-center text-xs text-muted-foreground sm:block">
          {busy ? (
            <><Kbd>Esc</Kbd> to stop</>
          ) : (
            <>
              <Kbd>Enter</Kbd> to send · <Kbd>Shift+Enter</Kbd> new line · <Kbd>↑</Kbd> edit last
              question · <Kbd>{modKey}+Shift+C</Kbd> copy last reply · <Kbd>/</Kbd> focus
            </>
          )}
        </p>
      </div>
    </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}
