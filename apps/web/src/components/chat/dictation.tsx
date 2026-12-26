"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ComposerVoice, ComposerVoiceButton } from "./catalog/composer";

// SpeechRecognition is not yet included in TypeScript's standard DOM types.
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type RecognitionError = { error: string };
type BrowserRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionError) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionConstructor = new () => BrowserRecognition;

function recognitionConstructor(): RecognitionConstructor | undefined {
  const browser = window as typeof window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

/** One-shot browser speech recognition. The host owns inserting the final text. */
export function ChatDictation({ disabled, onTranscript }: { disabled?: boolean; onTranscript: (text: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recognitionRef = useRef<BrowserRecognition | null>(null);
  const callbackRef = useRef(onTranscript);
  const resultsRef = useRef(new Map<number, string>());

  useEffect(() => { callbackRef.current = onTranscript; }, [onTranscript]);
  useEffect(() => {
    setSupported(Boolean(recognitionConstructor()));
    return () => {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (recognition) { recognition.onstart = null; recognition.onresult = null; recognition.onend = null; recognition.onerror = null; recognition.abort(); }
    };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  const start = () => {
    const Constructor = recognitionConstructor();
    if (!Constructor || disabled || recognitionRef.current) return;
    const recognition = new Constructor();
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    resultsRef.current.clear();
    recognition.onstart = () => setRecording(true);
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result?.isFinal) resultsRef.current.set(i, result[0].transcript);
      }
    };
    recognition.onerror = (event) => {
      if (event.error === "aborted") return;
      toast.error(event.error === "not-allowed" || event.error === "service-not-allowed" ? "Microphone access was denied." : event.error === "no-speech" ? "No speech was detected. Try again." : "Voice input failed. Try again.");
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setActive(false);
      setRecording(false);
      const text = [...resultsRef.current.entries()].sort(([a], [b]) => a - b).map(([, value]) => value.trim()).filter(Boolean).join(" ");
      resultsRef.current.clear();
      if (text) callbackRef.current(text);
    };
    recognitionRef.current = recognition;
    setSeconds(0);
    setActive(true);
    try { recognition.start(); }
    catch { recognitionRef.current = null; setActive(false); setRecording(false); toast.error("Couldn't start voice input."); }
  };
  const stop = () => {
    if (!recognitionRef.current) return;
    setRecording(false);
    try { recognitionRef.current.stop(); } catch { /* Already stopping. */ }
  };

  if (!supported) return null;
  return <div className="flex items-center gap-2">
    {active && <ComposerVoice recording={recording} seconds={seconds} aria-live="polite" />}
    <ComposerVoiceButton active={active} disabled={disabled && !active} onClick={active ? stop : start} title={active ? "Stop voice input" : "Start voice input. Your browser provider may process audio."} />
  </div>;
}
