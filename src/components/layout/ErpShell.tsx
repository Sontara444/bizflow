"use client";

import { useState, type ReactNode } from "react";
import type { WorkspaceUser } from "@/modules/employees/employee.types";
import { Navbar } from "./Navbar";
import { Sidebar } from "./Sidebar";

interface ErpShellProps {
  user: WorkspaceUser;
  children: ReactNode;
}

/**
 * Client shell coordinating the responsive sidebar drawer, desktop collapse state, and top navbar.
 */
export function ErpShell({ user, children }: ErpShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#F6F7FB] bg-[radial-gradient(ellipse_at_top_right,rgba(113,75,103,0.045),transparent_52%)]">
      <Sidebar
        user={user}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar user={user} onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
