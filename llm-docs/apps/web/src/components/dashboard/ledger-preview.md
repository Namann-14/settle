# apps/web/src/components/dashboard/ledger-preview.tsx

**Purpose:** A decorative still of the Overview ledger, shown beside the "Nothing to settle yet" empty state so a new user sees what the page will look like once a group has expenses.

**Key contents:** `LedgerPreview({ currency })`: two columns ("Owed to you" / "You owe") with serif totals, three made-up people with amounts, and placeholder bar rows; cropped at the bottom with a mask so only placeholder rows run off the edge.

**Depends on / used by:** `formatMoney` from `lib/balances` (amounts follow the user's currency). Used by `standing.tsx` in the no-groups state.

**Decisions & caveats:** Built to the stageshow skill's craft rules (real words only on the story, one line per row in a small surface, bars for filler, no plate or shadow behind it, only filler bleeds), using the real ledger's own surfaces so it doesn't stand out. Static on purpose: the app doesn't loop or self-play. `aria-hidden`, since the copy next to it says the same thing.
