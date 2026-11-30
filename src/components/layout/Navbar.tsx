"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Menu, Search, UserCircle2 } from "lucide-react";
import { toast } from "sonner";
import { getActiveNavItem } from "@/config/navigation";

interface NavbarProps {
  onOpenMobileMenu: () => void;
}

/**
 * Top ERP header bar displaying the active module title, quick search UI, and login link.
 */
export function Navbar({ onOpenMobileMenu }: NavbarProps) {
  const pathname = usePathname();
  const activeItem = getActiveNavItem(pathname);

  const handleNoticeClick = () => {
    toast.info("Notifications will be connected in a future milestone.");
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div>
          <h1 className="text-base font-semibold text-slate-900 sm:text-lg">
            {activeItem?.label ?? "BizFlow ERP"}
          </h1>
          <p className="hidden text-xs text-slate-500 sm:block">
            BizFlow Workspace
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative hidden md:block">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Search modules..."
            aria-label="Search modules"
            className="h-9 w-56 rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-700 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none lg:w-64"
          />
        </div>

        <button
          type="button"
          onClick={handleNoticeClick}
          className="relative rounded-lg border border-slate-200 p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
        </button>

        <Link
          href="/login"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
        >
          <UserCircle2 className="h-4 w-4 text-slate-500" />
          <span>Sign In</span>
        </Link>
      </div>
    </header>
  );
}
