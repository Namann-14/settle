"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { ChartPie, Receipt, Users, Wallet } from "lucide-react";
import { ComposerCommandItem, ComposerMenu, useSlashMatches, type ComposerCommand } from "./catalog/composer";

const commands: readonly (ComposerCommand & { text: string })[] = [
  { name: "balances", description: "Ask about current balances", icon: Wallet, text: "What are my current balances?" },
  { name: "spending", description: "Summarize spending this month", icon: ChartPie, text: "Summarize my spending this month" },
  { name: "expenses", description: "Show recent expenses", icon: Receipt, text: "Show my recent expenses" },
  { name: "groups", description: "List my groups", icon: Users, text: "Which groups am I in?" },
];

/** Wrap the composer form so arrow keys and Enter act on the menu first. */
export function ChatSlashCommands({ value, onInsert, children }: { value: string; onInsert: (text: string) => void; children: ReactNode }) {
  const matches = useSlashMatches(value, commands);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  const isOpen = matches.length > 0 && dismissedFor !== value;
  const index = Math.min(activeIndex, Math.max(0, matches.length - 1));
  const choose = (name: string) => {
    const command = commands.find((item) => item.name === name);
    if (command) onInsert(command.text);
    setActiveIndex(0);
  };
  const onKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!isOpen || event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault(); event.stopPropagation();
      setDismissedFor(value);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault(); event.stopPropagation();
      setActiveIndex((current) => (current + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
    } else if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault(); event.stopPropagation();
      const selected = matches[index];
      if (selected) choose(selected.name);
    }
  };
  return <div className="relative" onKeyDownCapture={onKeyDownCapture}>
    {isOpen && <ComposerMenu open role="listbox" aria-label="Chat commands">
      {matches.map((command, itemIndex) => <ComposerCommandItem key={command.name} role="option" aria-selected={itemIndex === index} command={command} active={itemIndex === index} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(command.name)} />)}
    </ComposerMenu>}
    {children}
  </div>;
}
