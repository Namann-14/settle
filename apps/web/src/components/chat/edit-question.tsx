"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { EditMessage } from "@/components/chat/catalog/edit-message";
import { MessageAction } from "@/components/chat/message-actions";

/** Edit a question locally, then place it in the main composer for review. */
export function EditQuestion({ text, onInsert, discardedReplies = 0, disabled = false }: { text: string; onInsert: (text: string) => void; discardedReplies?: number; disabled?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  return <div className="relative">
    <MessageAction label="Edit" disabled={disabled} onClick={() => { setDraft(text); setEditing(true); }}><Pencil /></MessageAction>
    {editing && <div className="absolute right-0 bottom-full z-20 mb-2 w-[min(24rem,80vw)]">
      <EditMessage editing value={draft} discardedReplies={discardedReplies} saveLabel="Start branch"
        onValueChange={setDraft} onCancel={() => setEditing(false)}
        onSave={() => { if (draft.trim()) { onInsert(draft); setEditing(false); } }} />
    </div>}
  </div>;
}
