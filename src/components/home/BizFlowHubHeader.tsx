"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  Globe,
  Menu,
  Store,
  User,
  X,
} from "lucide-react";

interface BizFlowHubHeaderProps {
  activePath?: "/" | "/apps";
}

const MEGA_MENU_GROUPS = [
  {
    title: "Finance & Admin",
    accent: "text-[#714B67]",
    links: [
      { label: "Accounting", href: "/accounting", desc: "Journals, bills & P&L" },
      { label: "Invoicing", href: "/invoices", desc: "Customer bills & payments" },
      { label: "Dashboard", href: "/dashboard", desc: "Executive KPI overview" },
      { label: "Studio", href: "/studio", desc: "Custom fields & rules" },
    ],
  },
  {
    title: "Sales & Commerce",
    accent: "text-teal-700",
    links: [
      { label: "CRM", href: "/crm", desc: "Pipeline & lead conversion" },
      { label: "Sales", href: "/sales", desc: "Quotes & sales orders" },
      { label: "Point of Sale", href: "/pos", desc: "Retail counter register" },
      { label: "Subscriptions", href: "/subscriptions", desc: "Recurring MRR & billing" },
      { label: "Email Marketing", href: "/marketing", desc: "Campaigns & CRM segments" },
      { label: "Website CMS", href: "/website", desc: "Pages & live /shop" },
      { label: "Websites Builder", href: "/websites", desc: "Multi-site builder hub" },
    ],
  },
  {
    title: "Operations & Services",
    accent: "text-amber-700",
    links: [
      { label: "Products", href: "/products", desc: "Master SKU catalog" },
      { label: "Inventory", href: "/inventory", desc: "Stock & audit movements" },
      { label: "Purchase", href: "/purchase", desc: "RFQs & vendor receipts" },
      { label: "Manufacturing", href: "/manufacturing", desc: "BOMs & production orders" },
      { label: "Projects", href: "/projects", desc: "Tasks & Kanban boards" },
      { label: "Timesheets", href: "/timesheets", desc: "Billable work logs" },
      { label: "Planning", href: "/planning", desc: "Team shift schedule" },
      { label: "Helpdesk", href: "/helpdesk", desc: "SLA tickets & support" },
    ],
  },
  {
    title: "Productivity & HR",
    accent: "text-sky-700",
    links: [
      { label: "Documents", href: "/documents", desc: "File vault & routing" },
      { label: "Knowledge", href: "/knowledge", desc: "Internal wiki & SOPs" },
      { label: "Sign", href: "/sign", desc: "e-Signatures & certs" },
      { label: "Discuss", href: "/discuss", desc: "Team chat channels" },
      { label: "AI Copilot", href: "/ai", desc: "Live ERP insights" },
      { label: "Employees (HR)", href: "/employees", desc: "Directory & time off" },
    ],
  },
] as const;

const INDUSTRY_LINKS = [
  {
    label: "Retail & Counter POS",
    href: "/#industries",
    desc: "Register checkout synced with live stock & cash journals",
  },
  {
    label: "Wholesale & Manufacturing",
    href: "/#industries",
    desc: "BOMs, vendor RFQs, stock reservations, and lot flow",
  },
  {
    label: "SaaS & Recurring Revenue",
    href: "/#industries",
    desc: "Contracts, MRR/ARR analytics, and automated renewals",
  },
  {
    label: "B2B Services & Support",
    href: "/#industries",
    desc: "CRM conversion, SLA helpdesk tickets, and client billing",
  },
] as const;

/**
 * Shared Odoo-inspired top navigation header with interactive Apps mega-menu,
 * Industries dropdown, responsive mobile drawer, and guest workspace CTAs.
 */
export function BizFlowHubHeader({ activePath = "/" }: BizFlowHubHeaderProps) {
  const [openMenu, setOpenMenu] = useState<"apps" | "industries" | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur-md"
      onMouseLeave={() => setOpenMenu(null)}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center text-2xl font-bold tracking-tight"
          >
            <span className="text-[#714B67]">biz</span>
            <span className="text-slate-400">flow</span>
          </Link>

          <nav
            aria-label="App Hub Navigation"
            className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex"
          >
            <button
              type="button"
              onMouseEnter={() => setOpenMenu("apps")}
              onClick={() =>
                setOpenMenu((prev) => (prev === "apps" ? null : "apps"))
              }
              aria-expanded={openMenu === "apps"}
              className={`inline-flex items-center gap-1 py-2 transition-colors hover:text-[#714B67] ${
                openMenu === "apps" || activePath === "/apps"
                  ? "font-semibold text-[#714B67]"
                  : ""
              }`}
            >
              <span>Apps</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  openMenu === "apps" ? "rotate-180" : ""
                }`}
              />
            </button>

            <button
              type="button"
              onMouseEnter={() => setOpenMenu("industries")}
              onClick={() =>
                setOpenMenu((prev) =>
                  prev === "industries" ? null : "industries"
                )
              }
              aria-expanded={openMenu === "industries"}
              className={`inline-flex items-center gap-1 py-2 transition-colors hover:text-[#714B67] ${
                openMenu === "industries" ? "font-semibold text-[#714B67]" : ""
              }`}
            >
              <span>Industries</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  openMenu === "industries" ? "rotate-180" : ""
                }`}
              />
            </button>

            <Link
              href="/#features"
              onMouseEnter={() => setOpenMenu(null)}
              className="py-2 transition-colors hover:text-[#714B67]"
            >
              Features
            </Link>

            <Link
              href="/#pricing"
              onMouseEnter={() => setOpenMenu(null)}
              className="py-2 transition-colors hover:text-[#714B67]"
            >
              Pricing
            </Link>

            <Link
              href="/shop"
              onMouseEnter={() => setOpenMenu(null)}
              className="inline-flex items-center gap-1.5 py-2 transition-colors hover:text-[#714B67]"
            >
              <Store className="h-3.5 w-3.5 text-[#714B67]" />
              <span>Storefront</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/apps"
            className={`hidden rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors sm:inline-flex md:hidden ${
              activePath === "/apps"
                ? "bg-[#F7F1F5] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            All Apps
          </Link>

          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#714B67]"
          >
            <User className="h-4 w-4 text-slate-500" />
            <span className="hidden sm:inline">Sign in</span>
          </Link>

          <Link
            href="/dashboard"
            className="rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5e3d55]"
          >
            Try it free
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Toggle site menu"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Desktop Apps Mega Menu */}
      {openMenu === "apps" && (
        <div className="hidden border-t border-slate-200/80 bg-white shadow-xl md:block">
          <div className="mx-auto max-w-6xl px-6 py-7">
            <div className="grid grid-cols-4 gap-6">
              {MEGA_MENU_GROUPS.map((group) => (
                <div key={group.title}>
                  <p
                    className={`border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider ${group.accent}`}
                  >
                    {group.title}
                  </p>
                  <ul className="mt-3 space-y-1.5">
                    {group.links.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setOpenMenu(null)}
                          className="group block rounded-lg px-2.5 py-2 transition-colors hover:bg-[#F7F1F5]/75"
                        >
                          <p className="text-sm font-semibold text-slate-900 group-hover:text-[#714B67]">
                            {item.label}
                          </p>
                          <p className="text-xs text-slate-500">{item.desc}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
              <span className="inline-flex items-center gap-2 text-slate-500">
                <Globe className="h-3.5 w-3.5 text-[#714B67]" />
                All modules open instantly in Guest Explorer mode — no sign-up required.
              </span>
              <Link
                href="/apps"
                onClick={() => setOpenMenu(null)}
                className="inline-flex items-center gap-1.5 font-semibold text-[#714B67] hover:underline"
              >
                <span>View full 24-app directory</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Industries Dropdown */}
      {openMenu === "industries" && (
        <div className="hidden border-t border-slate-200/80 bg-white shadow-xl md:block">
          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 px-6 py-6 lg:grid-cols-4">
            {INDUSTRY_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setOpenMenu(null)}
                className="group rounded-xl border border-slate-200/75 bg-slate-50/60 p-4 transition-all hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50"
              >
                <p className="text-sm font-semibold text-slate-900 group-hover:text-[#714B67]">
                  {item.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {item.desc}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 shadow-lg md:hidden">
          <div className="space-y-3 text-sm">
            <Link
              href="/apps"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 font-semibold text-[#714B67] hover:bg-[#F7F1F5]"
            >
              Browse All 24 Apps
            </Link>
            <Link
              href="/#features"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
            >
              Interactive Workflow Showcase
            </Link>
            <Link
              href="/#industries"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
            >
              Industries
            </Link>
            <Link
              href="/#pricing"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
            >
              Pricing Calculator
            </Link>
            <Link
              href="/shop"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
            >
              Public Storefront (/shop)
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
