"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutGrid, LogIn, LogOut, Menu, Search } from "lucide-react";
import { toast } from "sonner";
import { ERP_NAV_ITEMS, getActiveNavItem } from "@/config/navigation";
import {
  ROLE_LABELS,
  type WorkspaceUser,
} from "@/modules/employees/employee.types";

interface NavbarProps {
  user: WorkspaceUser;
  onOpenMobileMenu: () => void;
}

/**
 * Top ERP header bar displaying the active module title & description,
 * quick-jump module search, App Hub link, and signed-in employee info.
 */
export function Navbar({ user, onOpenMobileMenu }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const activeItem = getActiveNavItem(pathname);

  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  const matchingModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ERP_NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [query]);

  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (matchingModules.length > 0) {
      router.push(matchingModules[0].href);
      setQuery("");
      setSearchFocused(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("Signed out.");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Failed to sign out.");
    }
  };

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex items-center justify-center rounded-xl border border-slate-200/80 p-2 text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
              {activeItem?.label ?? "BizFlow ERP"}
            </h1>
            {activeItem && (
              <span className="hidden rounded-full border border-[#714B67]/12 bg-[#F7F1F5] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#714B67] md:inline-flex">
                {activeItem.group}
              </span>
            )}
          </div>
          <p className="hidden truncate text-xs text-slate-500 sm:block">
            {activeItem?.description ?? "BizFlow Workspace"}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <form
          onSubmit={handleSearchSubmit}
          className="relative hidden md:block"
        >
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
            placeholder="Jump to module..."
            aria-label="Jump to module"
            className="h-9 w-52 rounded-xl border border-slate-200/80 bg-slate-100/70 pr-3 pl-9 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#714B67]/50 focus:bg-white focus:ring-3 focus:ring-[#714B67]/12 focus:outline-none lg:w-64"
          />

          {searchFocused && query.trim().length > 0 && (
            <div className="absolute right-0 mt-1.5 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
              {matchingModules.length === 0 ? (
                <p className="px-3.5 py-3 text-xs text-slate-500">
                  No matching modules.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {matchingModules.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          onMouseDown={() => {
                            setQuery("");
                            setSearchFocused(false);
                          }}
                          className="flex items-center gap-2.5 px-3.5 py-2.5 text-sm hover:bg-[#F5EFF3]/60"
                        >
                          <Icon className="h-4 w-4 shrink-0 text-[#714B67]" />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900">
                              {item.label}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {item.href}
                            </p>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </form>

        <Link
          href="/"
          title="Open BizFlow App Hub"
          aria-label="Open BizFlow App Hub"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 transition-colors hover:border-[#714B67]/30 hover:bg-[#F7F1F5] hover:text-[#714B67]"
        >
          <LayoutGrid className="h-4 w-4" />
        </Link>

        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/75 py-1 pr-2 pl-1.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#714B67]/15 bg-[#F7F1F5] text-xs font-semibold text-[#714B67]">
            {initials || "BF"}
          </div>
          <div className="hidden text-left sm:block">
            <p className="text-xs font-semibold leading-tight text-slate-900">
              {user.name}
            </p>
            <p className="text-[11px] leading-tight text-slate-500">
              {ROLE_LABELS[user.role]}
            </p>
          </div>
          {user.isGuest ? (
            <Link
              href="/login"
              className="ml-1 inline-flex items-center gap-1 rounded-lg bg-[#714B67] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#5E3D55]"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="ml-1 rounded-md p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
