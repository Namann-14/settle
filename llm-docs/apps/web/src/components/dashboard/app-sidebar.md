# apps/web/src/components/dashboard/app-sidebar.tsx

**Purpose:** Dashboard sidebar shell.

**Key contents:** `AppSidebar`: collapsible-to-icons sidebar with a logo link (`SettleMark` plus "Settle", only the mark when collapsed), `NavMain`, `NavChats` and a Clerk `UserButton` footer.

**Depends on / used by:** Uses `@settle/ui` sidebar, `settle-logo.tsx`, `nav-main.tsx`, `nav-chats.tsx`, Clerk. Mounted in the dashboard layout.

**Decisions & caveats:** Nothing notable. The footer `UserButton` was removed on 2026-11-15: the topbar already carries the account menu, so the avatar appeared twice.
