# apps/web/src/components/dashboard/motion.tsx

**Purpose:** The signed-in app's motion vocabulary: a provider plus the few primitives that animate a state change (selection moved, value changed, row arrived or left).

**Key contents:** `DashboardMotion` (MotionConfig with `reducedMotion="user"` + `LazyMotion` with `domMax`, strict), `EASE` / `SLIDE` (the landing page's curve, 240ms tween), `SelectionPill` (shared-layout indicator that slides between options; render it only inside the active option, `id` unique per control), `ChangingValue` (a value keyed by its formatted string; the old one lifts out and the new one settles in, no animation on first render), `ListMotion` + `rowMotion` (AnimatePresence with `initial={false}`; props for an `m.li` so rows added or removed after load fade in/out and neighbours shift by transform), re-exported `m`.

**Depends on / used by:** `motion/react`, `@settle/ui` `cn`. Provider mounted in `providers/dashboard-providers.tsx`. Used by `panel.tsx` (Segmented, SegmentedNav, FigureStrip), `nav-main.tsx`, `standing.tsx`, `overview-lists.tsx`, `this-month-card.tsx`, `expenses/expenses-page.tsx`, `groups/group-detail.tsx`.

**Decisions & caveats:** Added 2026-11-15 when the user asked for subtle dashboard animation. Every animation must answer a cause; nothing plays on load beyond the route entrance in `app/dashboard/template.tsx`, nothing loops or staggers. Transform and opacity only (layout animation is `layout="position"`, which motion applies as a transform). `LazyMotion strict` means any `motion.*` import under the dashboard throws: use `m.*`. `domMax` (not `domAnimation`) is needed for `layoutId`. `ChangingValue` stacks old and new in one grid cell, so its width is the wider of the two during the swap.
