"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { MessageActions } from "@/components/chat/catalog/message-actions";

/** Catalog action row. Feedback remains with the existing persisted feedback control. */
export function SelectedMessageActions({ text, onRegenerate, regenerating = false }: {
  text: string;
  onRegenerate?: () => void;
  regenerating?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return <MessageActions copied={copied} reaction={null} regenerating={regenerating} onRegenerate={onRegenerate}
    onCopy={async () => {
      try { await navigator.clipboard.writeText(text); setCopied(true); }
      catch { toast.error("Couldn't copy to clipboard"); }
    }} />;
}
