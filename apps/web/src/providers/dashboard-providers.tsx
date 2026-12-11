"use client";

import { Toaster } from "@settle/ui/components/sonner";
import { TooltipProvider } from "@settle/ui/components/tooltip";

import { DashboardMotion } from "@/components/dashboard/motion";

import { QueryProvider } from "./query-provider";

export function DashboardProviders({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <TooltipProvider>
        <DashboardMotion>{children}</DashboardMotion>
      </TooltipProvider>
      <Toaster richColors />
    </QueryProvider>
  );
}
