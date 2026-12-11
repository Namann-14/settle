"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HandCoins,
  LayoutDashboard,
  Receipt,
  Settings,
  SquarePen,
  Users,
  Wallet,
} from "lucide-react";

import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@settle/ui/components/sidebar";

import { SelectionPill } from "@/components/dashboard/motion";

export const NAV_ITEMS = [
  { title: "New chat", url: "/dashboard" as const, icon: SquarePen },
  { title: "Overview", url: "/dashboard/overview" as const, icon: LayoutDashboard },
  { title: "Spending", url: "/dashboard/spending" as const, icon: Wallet },
  { title: "Groups", url: "/dashboard/groups" as const, icon: Users },
  { title: "Expenses", url: "/dashboard/expenses" as const, icon: Receipt },
  { title: "Settlements", url: "/dashboard/settlements" as const, icon: HandCoins },
  { title: "Settings", url: "/dashboard/settings" as const, icon: Settings },
];

// "/dashboard" only matches exactly; the rest also match their sub-pages
// (e.g. /dashboard/groups/<id> keeps Groups highlighted).
function isActive(pathname: string, url: string) {
  return url === "/dashboard" ? pathname === url : pathname === url || pathname.startsWith(`${url}/`);
}

export function NavMain() {
  const pathname = usePathname();

  return (
    <SidebarGroup>
      <SidebarMenu>
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.url);
          return (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                render={<Link href={item.url} />}
                isActive={active}
                tooltip={item.title}
                // The active fill is one shared pill that slides to the new
                // page, so the static data-active fill is turned off here.
                className="relative isolate transition-colors duration-150 data-active:bg-transparent"
              >
                {active && <SelectionPill id="nav-main" className="rounded-lg bg-sidebar-accent" />}
                <item.icon />
                <span>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
