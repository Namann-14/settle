import { cn } from "@settle/ui/lib/utils";

import { formatMoney } from "@/lib/balances";

// A still of the Overview ledger as it will look once a group has expenses,
// shown in the empty state so a new user sees what they are building toward.
// Built to the stageshow craft rules: the real ledger's own surfaces and
// sizes, real words only on what the story is about (the two column heads,
// their totals, and a few people with amounts), one line per row as in any
// small surface, quiet bars for the rest, and a bottom crop that lets only
// filler run off the edge. Decorative, so hidden
// from assistive tech; the copy beside it says the same thing in words.

type Row = { initials: string; name: string; amount: number } | { bar: number };

const OWED: Row[] = [
  { initials: "MR", name: "Maya R.", amount: 1840 },
  { initials: "AK", name: "Arjun K.", amount: 620 },
  { bar: 52 },
];
const OWE: Row[] = [{ initials: "SL", name: "Sana L.", amount: 410 }, { bar: 64 }, { bar: 44 }];

function Line({ row, tone, currency }: { row: Row; tone: string; currency: string }) {
  if ("bar" in row) {
    return (
      <div className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-2.5 border-b border-border/50 py-2 last:border-b-0">
        <span className="size-7 rounded-full bg-muted" />
        <span className="h-2 rounded-full bg-muted" style={{ width: `${row.bar}%` }} />
        <span className="h-2 w-10 rounded-full bg-muted" />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-2.5 border-b border-border/50 py-2 last:border-b-0">
      <span className="flex size-7 items-center justify-center rounded-full bg-accent text-micro font-semibold text-primary">
        {row.initials}
      </span>
      <span className="truncate text-xs font-medium">{row.name}</span>
      <span className={cn("text-xs font-semibold tabular-nums", tone)}>{formatMoney(row.amount, currency)}</span>
    </div>
  );
}

function Column({
  title,
  rows,
  tone,
  currency,
  className,
}: {
  title: string;
  rows: Row[];
  tone: string;
  currency: string;
  className?: string;
}) {
  const total = rows.reduce((sum, row) => sum + ("amount" in row ? row.amount : 0), 0);
  return (
    <div className={cn("flex flex-col px-4 pt-3.5", className)}>
      <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2.5">
        <span className="text-xs font-semibold">{title}</span>
        <span className={cn("font-display text-xl leading-none tabular-nums", tone)}>
          {formatMoney(total, currency)}
        </span>
      </div>
      {rows.map((row, i) => (
        <Line key={i} row={row} tone={tone} currency={currency} />
      ))}
    </div>
  );
}

export function LedgerPreview({ currency, className }: { currency: string; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        // The crop: the card runs off the bottom of its frame, faded so only
        // the placeholder rows bleed. Never a plate or a shadow behind it.
        "pointer-events-none relative h-60 overflow-hidden select-none [mask-image:linear-gradient(to_bottom,black_70%,transparent)]",
        className,
      )}
    >
      <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-card">
        <Column title="Owed to you" rows={OWED} tone="text-primary" currency={currency} />
        <Column
          title="You owe"
          rows={OWE}
          tone="text-destructive"
          currency={currency}
          className="border-l border-border"
        />
      </div>
    </div>
  );
}
