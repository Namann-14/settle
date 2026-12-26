"use client";

import type { ComponentProps } from "react";
import { useEffect, useState } from "react";
import { cn } from "@settle/ui/lib/utils";
import { mono, ShimmerLabel } from "./surfaces";

export function ThinkingIndicator({
  label,
  elapsed,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "label" | "elapsed"> & {
  label: string;
  elapsed?: string;
}) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (elapsed !== undefined) return;
    const started = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [elapsed]);
  const duration = elapsed ?? (seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`);
  return (
    <div
      data-slot="thinking-indicator"
      className={cn(
        "text-muted-foreground flex items-center gap-2.5 text-sm",
        className,
      )}

      {...props}
    >
      <span
        aria-hidden
        className="size-1.5 shrink-0 animate-pulse rounded-full bg-blue-500 motion-reduce:animate-none dark:bg-blue-400"
      />
      <ShimmerLabel
        key={label}
        className="fade-in slide-in-from-bottom-1 animate-in relative inline-block min-w-0 truncate leading-tight duration-300"
      >
        {label}
      </ShimmerLabel>
      {duration && (
        <span
          aria-label={`Elapsed ${duration}`}
          className={cn(mono, "text-muted-foreground shrink-0 tabular-nums")}
        >
          {duration}
        </span>
      )}
    </div>
  );
}
