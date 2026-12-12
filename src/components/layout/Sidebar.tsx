"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  LogIn,
  LogOut,
  X,
} from "lucide-react";
import { RiStackLine } from "react-icons/ri";
import { toast } from "sonner";
import { ERP_NAV_ITEMS, NAV_GROUPS } from "@/config/navigation";
import {
  ROLE_LABELS,
  type WorkspaceUser,
} from "@/modules/employees/employee.types";

interface SidebarProps {
  user: WorkspaceUser;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

/**
 * Responsive Odoo-inspired ERP sidebar with grouped modules, App Hub switcher,
 * desktop collapse toggle, and mobile slide-over drawer.
 */
export function Sidebar({
  user,
  mobileOpen,
  onCloseMobile,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("Signed out successfully.");
      onCloseMobile();
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Failed to sign out. Please try again.");
    }
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200/75 bg-white/95 backdrop-blur-sm transition-all duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "w-64 lg:w-[76px]" : "w-64"}`}
        aria-label="Primary ERP Navigation"
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200/70 px-4">
          <Link
            href="/"
            onClick={onCloseMobile}
            title="BizFlow App Hub"
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#714B67] to-[#8C5E80] text-white shadow-xs">
              <RiStackLine className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="flex flex-col">
                <span className="text-sm font-bold tracking-tight text-slate-900">
                  <span className="text-[#714B67]">biz</span>flow
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  ERP Suite
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Grouped Module Navigation */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((group) => {
            const items = ERP_NAV_ITEMS.filter((item) => item.group === group);
            if (items.length === 0) return null;

            return (
              <div key={group} className="space-y-1">
                {!collapsed && (
                  <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {group}
                  </p>
                )}
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={onCloseMobile}
                      title={collapsed ? item.label : undefined}
                      className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                        isActive
                          ? "bg-[#F7F1F5] text-[#714B67] ring-1 ring-[#714B67]/12 shadow-[0_1px_2px_rgba(113,75,103,0.06)]"
                          : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                      } ${collapsed ? "lg:justify-center lg:px-2" : ""}`}
                    >
                      <Icon
                        className={`h-4.5 w-4.5 shrink-0 transition-colors ${
                          isActive
                            ? "text-[#714B67]"
                            : "text-slate-400 group-hover:text-slate-600"
                        }`}
                      />
                      <span className={collapsed ? "lg:hidden" : ""}>
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* App Hub Switcher, Employee Info & Logout */}
        <div className="space-y-2 border-t border-slate-200/70 p-3">
          <Link
            href="/"
            onClick={onCloseMobile}
            title={collapsed ? "App Hub" : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-[#F7F1F5]/60 hover:text-[#714B67] ${
              collapsed ? "lg:justify-center lg:px-2" : ""
            }`}
          >
            <LayoutGrid className="h-4.5 w-4.5 shrink-0 text-slate-400" />
            <span className={collapsed ? "lg:hidden" : ""}>App Hub</span>
          </Link>

          {!collapsed && (
            <div className="rounded-xl border border-slate-200/70 bg-slate-50/80 px-3 py-2">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {ROLE_LABELS[user.role]} &middot; {user.department}
              </p>
            </div>
          )}

          {user.isGuest ? (
            <Link
              href="/login"
              onClick={onCloseMobile}
              title={collapsed ? "Sign In" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl bg-[#714B67] px-3 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55] ${
                collapsed ? "lg:justify-center lg:px-2" : ""
              }`}
            >
              <LogIn className="h-4.5 w-4.5 shrink-0" />
              <span className={collapsed ? "lg:hidden" : ""}>Sign In</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              title={collapsed ? "Sign Out" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700 ${
                collapsed ? "lg:justify-center lg:px-2" : ""
              }`}
            >
              <LogOut className="h-4.5 w-4.5 shrink-0 text-slate-400" />
              <span className={collapsed ? "lg:hidden" : ""}>Sign Out</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
