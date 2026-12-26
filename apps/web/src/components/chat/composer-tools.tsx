"use client";

import { useEffect, useState } from "react";
import { BookOpen, Command, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CommandPalette, type PaletteCommand } from "./catalog/command-palette";
import { PromptLibrary, type SavedPrompt } from "./catalog/prompt-library";

/** A small library of prompts the person explicitly saves in this browser. */
export function ChatPromptLibrary({ chatId, currentText, onInsert }: { chatId: string; currentText: string; onInsert: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("");
  const [prompts, setPrompts] = useState<SavedPrompt[]>([]);
  const storageKey = `settle:chat-prompts:${chatId}`;

  useEffect(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      if (Array.isArray(value)) setPrompts(value.filter((p): p is SavedPrompt => p && typeof p.id === "string" && typeof p.name === "string" && typeof p.body === "string" && Array.isArray(p.variables) && p.variables.every((v: unknown) => typeof v === "string")));
    } catch { setPrompts([]); }
  }, [storageKey]);

  const saveList = (list: SavedPrompt[]) => {
    setPrompts(list);
    try { localStorage.setItem(storageKey, JSON.stringify(list)); } catch { toast.error("Couldn't save prompts in this browser; they will be lost when you leave."); }
  };
  const save = () => {
    if (!name.trim() || !currentText.trim()) return;
    const prompt: SavedPrompt = { id: crypto.randomUUID(), name: name.trim(), body: currentText, variables: Array.from(new Set(Array.from(currentText.matchAll(/\{([\w-]+)\}/g), (match) => match[1]!))) };
    saveList([...prompts, prompt]);
    setSelectedId(prompt.id);
    setName("");
  };
  const selected = prompts.find((prompt) => prompt.id === selectedId);

  return <div className="relative">
    <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label="Saved prompts" title="Saved prompts" className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2"><BookOpen className="size-4" /></button>
    {open && <section aria-label="Saved prompts" className="absolute bottom-full left-0 z-30 mb-2 w-[min(22rem,85vw)] rounded-2xl border border-border bg-popover p-3 shadow-lg">
      <p className="mb-2 text-xs text-muted-foreground">Saved in this browser for this chat.</p>
      <PromptLibrary prompts={prompts} query={query} selectedId={selectedId} onQueryChange={setQuery} onSelect={setSelectedId} onInsert={(id) => { const prompt = prompts.find((item) => item.id === id); if (prompt) { onInsert(prompt.body); setOpen(false); } }} className="max-w-none border-0 p-0" />
      {prompts.length === 0 && <p className="py-2 text-xs text-muted-foreground">Save text from the composer to use it again.</p>}
      {selected && <div className="mt-2 flex items-center gap-4"><button type="button" onClick={() => { onInsert(selected.body); setOpen(false); }} className="text-xs font-medium">Insert prompt</button><button type="button" onClick={() => { saveList(prompts.filter((prompt) => prompt.id !== selected.id)); setSelectedId(""); }} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive"><Trash2 className="size-3" />Delete selected prompt</button></div>}
      <div className="mt-3 flex gap-2 border-t border-border pt-3"><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name this prompt" aria-label="Name this prompt" className="min-w-0 flex-1 rounded-md border border-border bg-transparent px-2 py-1.5 text-xs" /><button type="button" disabled={!name.trim() || !currentText.trim()} onClick={save} className="rounded-md border border-border px-2 py-1 text-xs disabled:opacity-50">Save draft</button></div>
    </section>}
  </div>;
}

/** The catalog command palette, wired only to actions supplied by the host. */
export function ChatCommandPalette({ actions }: { actions: readonly (PaletteCommand & { run: () => void })[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState("");
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.code === "KeyP") { event.preventDefault(); setOpen((value) => !value); }
      else if (event.key === "Escape" && open) { event.preventDefault(); event.stopImmediatePropagation(); setOpen(false); }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open]);
  return <div className="relative">
    <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label="Chat commands" title="Chat commands (Ctrl+Shift+P)" className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2"><Command className="size-4" /></button>
    {open && <CommandPalette className="absolute bottom-full left-0 z-30 mb-2 w-[min(22rem,85vw)] shadow-lg" commands={actions} query={query} activeId={activeId || actions.find((action) => action.label.toLowerCase().includes(query.toLowerCase()))?.id || ""} onQueryChange={(value) => { setQuery(value); setActiveId(""); }} onActiveChange={setActiveId} onRun={(id) => { const action = actions.find((item) => item.id === id); setOpen(false); action?.run(); }} />}
  </div>;
}
