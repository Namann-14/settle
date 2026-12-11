"use client";

import Link from "next/link";

import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
} from "@settle/ui/components/sidebar";

import { NavChats } from "@/components/dashboard/nav-chats";
import { NavMain } from "@/components/dashboard/nav-main";
import { SettleMark } from "@/components/settle-logo";

// The account menu lives in the topbar only; a second avatar in the sidebar
// footer duplicated it.
export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-2 py-1.5 font-display text-lg"
        >
          <SettleMark className="size-5" />
          <span className="group-data-[collapsible=icon]:hidden">Settle</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <NavMain />
        <NavChats />
      </SidebarContent>
    </Sidebar>
  );
}
