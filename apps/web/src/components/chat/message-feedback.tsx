"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ThumbsDown, ThumbsUp, X } from "lucide-react";
import { toast } from "sonner";
import { FeedbackDialog } from "@/components/chat/catalog/feedback-dialog";
import { MessageAction } from "@/components/chat/message-actions";

const REASONS = ["Not factual", "Didn't follow instructions", "Too long", "Unsafe"] as const;
type Reason = typeof REASONS[number];
type Feedback = { checkpoint_id: string; rating: "positive" | "negative"; reasons: Reason[]; comment: string };

async function readFeedback(chatId: string): Promise<Feedback[]> {
  const response = await fetch(`/api/chat/threads/${encodeURIComponent(chatId)}/feedback`);
  if (!response.ok) throw new Error("Couldn't load feedback");
  return ((await response.json()) as { feedback: Feedback[] }).feedback;
}

/** Render only after a reply has a saved checkpoint ID. */
export function MessageFeedback({ chatId, checkpointId }: { chatId: string; checkpointId: string }) {
  const queryClient = useQueryClient();
  const key = ["chat-feedback", chatId] as const;
  const query = useQuery({ queryKey: key, queryFn: () => readFeedback(chatId), retry: false });
  const current = query.data?.find((item) => item.checkpoint_id === checkpointId);
  const [open, setOpen] = useState(false);
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const save = useMutation({
    mutationFn: async (payload: Feedback) => {
      const response = await fetch(`/api/chat/threads/${encodeURIComponent(chatId)}/feedback`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("Couldn't save feedback. Please try again.");
      return payload;
    },
    onSuccess: (payload) => {
      queryClient.setQueryData<Feedback[]>(key, (old = []) => [...old.filter((item) => item.checkpoint_id !== checkpointId), payload]);
      if (payload.rating === "negative") setSent(true);
      else { setOpen(false); toast.success("Feedback saved"); }
    },
    onError: () => toast.error("Couldn't save feedback. Please try again."),
  });

  return <div className="relative flex items-center">
    <MessageAction label="Good response" aria-pressed={current?.rating === "positive"} disabled={query.isPending || query.isError || save.isPending} onClick={() => save.mutate({ checkpoint_id: checkpointId, rating: "positive", reasons: [], comment: "" })}><ThumbsUp className={current?.rating === "positive" ? "fill-current" : undefined} /></MessageAction>
    <MessageAction label="Report a problem" aria-pressed={current?.rating === "negative"} disabled={query.isPending || query.isError || save.isPending} onClick={() => { setReasons(current?.rating === "negative" ? current.reasons : []); setNote(current?.rating === "negative" ? current.comment : ""); setSent(false); setOpen(true); }}><ThumbsDown className={current?.rating === "negative" ? "fill-current" : undefined} /></MessageAction>
    {query.isError && <button type="button" onClick={() => query.refetch()} className="text-xs text-muted-foreground underline">Retry feedback</button>}
    {open && <div role="dialog" aria-label="Response feedback" className="absolute bottom-full left-0 z-30 mb-2 w-[min(22rem,85vw)]">
      <button type="button" aria-label="Close feedback" onClick={() => setOpen(false)} className="absolute right-2 top-2 z-10 rounded p-1 text-muted-foreground hover:bg-muted"><X className="size-4" /></button>
      <FeedbackDialog reasons={REASONS} selected={reasons} note={note} sent={sent}
        onToggleReason={(reason) => setReasons((old) => old.includes(reason as Reason) ? old.filter((item) => item !== reason) : [...old, reason as Reason])}
        onNoteChange={(value) => setNote(value.slice(0, 2000))}
        onSubmit={save.isPending ? undefined : () => save.mutate({ checkpoint_id: checkpointId, rating: "negative", reasons, comment: note.trim() })} />
    </div>}
  </div>;
}
