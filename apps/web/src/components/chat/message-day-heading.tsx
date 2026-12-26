"use client";

import { DayHeading } from "@/components/chat/catalog/day-separator";

/** Display only genuine persisted timestamps; missing history dates remain unlabelled. */
export function MessageDayHeading({ createdAt, previousCreatedAt }: { createdAt?: string; previousCreatedAt?: string }) {
  if (!createdAt) return null;
  const current = new Date(createdAt);
  if (Number.isNaN(current.getTime())) return null;
  const previous = previousCreatedAt ? new Date(previousCreatedAt) : null;
  const isSameDay = previous && !Number.isNaN(previous.getTime()) && current.toDateString() === previous.toDateString();
  if (isSameDay) return null;
  return <DayHeading day={new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(current)} />;
}
