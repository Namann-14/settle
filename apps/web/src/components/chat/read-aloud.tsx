"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { ReadAloud } from "@/components/read-aloud";
import { MessageAction } from "@/components/chat/message-actions";

export function MessageReadAloud({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(-1);
  const [seconds, setSeconds] = useState(0);
  const [rate, setRate] = useState(1);
  const [supported, setSupported] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const words = text.trim().split(/\s+/).filter(Boolean);

  useEffect(() => {
    setSupported("speechSynthesis" in window);
    return () => { if (utteranceRef.current) window.speechSynthesis.cancel(); };
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [playing]);

  const toggle = () => {
    if (playing) {
      window.speechSynthesis.pause();
      setPlaying(false);
    } else if (utteranceRef.current && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setPlaying(true);
    } else {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = rate;
      utterance.onboundary = (event) => setIndex(text.slice(0, event.charIndex).trim().split(/\s+/).filter(Boolean).length);
      utterance.onend = () => { utteranceRef.current = null; setPlaying(false); setIndex(words.length); };
      utterance.onerror = () => { utteranceRef.current = null; setPlaying(false); };
      utteranceRef.current = utterance;
      setSeconds(0);
      setIndex(0);
      setPlaying(true);
      window.speechSynthesis.speak(utterance);
    }
  };

  if (!supported) return null;
  return <div>
    <MessageAction label="Read aloud" onClick={() => {
      if (open && utteranceRef.current) {
        window.speechSynthesis.cancel();
        utteranceRef.current = null;
        setPlaying(false);
      }
      setOpen((value) => !value);
    }}><Volume2 /></MessageAction>
    {open && <ReadAloud words={words} spokenIndex={index} playing={playing} rate={rate}
      elapsed={`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`} duration="—"
      onToggle={toggle} onRateChange={() => { window.speechSynthesis.cancel(); utteranceRef.current = null; setPlaying(false); setIndex(-1); setRate((value) => value >= 1.5 ? 0.75 : value + 0.25); }} />}
  </div>;
}
