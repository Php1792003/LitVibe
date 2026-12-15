"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { isWorkspaceRoute } from "./footer";

/**
 * Right-hand app column. On workspace routes (e.g. class chat) it locks to the viewport height
 * so the workspace fills the screen like a native app, with no page scroll and no footer.
 */
export function AppColumn({ children }: { children: React.ReactNode }) {
  const workspace = isWorkspaceRoute(usePathname());
  return (
    <div
      className={cn(
        "flex flex-col lg:pl-[264px]",
        workspace ? "h-dvh overflow-hidden" : "min-h-screen",
      )}
    >
      {children}
    </div>
  );
}

export function AppMain({ children }: { children: React.ReactNode }) {
  const workspace = isWorkspaceRoute(usePathname());
  return (
    <main
      className={cn(
        "mx-auto w-full flex-1",
        workspace
          ? "flex min-h-0 max-w-[1600px] flex-col overflow-y-auto px-2.5 py-2.5 sm:px-4 sm:py-4 lg:px-5"
          : "max-w-[1400px] px-3.5 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8",
      )}
    >
      {children}
    </main>
  );
}
