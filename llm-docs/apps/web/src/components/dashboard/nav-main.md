# apps/web/src/components/dashboard/nav-main.tsx

**Purpose:** Primary sidebar navigation.

**Key contents:** `NAV_ITEMS` (exported; the search palette lists them as Pages) and `NavMain`, which renders New chat, Overview, Spending, Groups, Expenses, Settlements, Settings links with active state.

**Depends on / used by:** Uses `@settle/ui` sidebar; rendered by `app-sidebar.tsx`.

**Decisions & caveats:** `/dashboard` matches exactly, others also match sub-routes so e.g. a group detail page keeps Groups highlighted. Routes use `as const` for typed Next links. Icons no longer scale on hover (app motion is colour-only, DESIGN.md). The active item's fill is a shared `SelectionPill` (`layoutId="nav-main"`) that slides between items; `data-active:bg-transparent` turns off the sidebar primitive's static fill (2026-11-15).
