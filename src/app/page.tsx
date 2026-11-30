import Link from "next/link";
import { ArrowRight, UserCircle2 } from "lucide-react";
import { OdooAppTile } from "@/components/home/OdooAppTile";

const APP_TILES = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: (
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <rect x="6" y="8" width="16" height="14" rx="3.5" fill="#714B67" />
        <rect x="26" y="8" width="16" height="20" rx="3.5" fill="#10B981" />
        <rect x="6" y="26" width="16" height="14" rx="3.5" fill="#F59E0B" />
        <rect x="26" y="32" width="16" height="8" rx="3" fill="#0EA5E9" />
      </svg>
    ),
  },
  {
    label: "CRM",
    href: "/crm",
    icon: (
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <path d="M24 8L40 24L24 40L8 24Z" fill="#14B8A6" />
        <path d="M24 8L40 24L24 24Z" fill="#0F766E" />
        <circle cx="24" cy="24" r="7" fill="#FFFFFF" />
        <circle cx="24" cy="24" r="3.5" fill="#714B67" />
      </svg>
    ),
  },
  {
    label: "Sales",
    href: "/sales",
    icon: (
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <path
          d="M9 12H39L35 30H13L9 12Z"
          fill="#F97316"
        />
        <path d="M13 30H35L32 36H16L13 30Z" fill="#FBBF24" />
        <circle cx="18" cy="39" r="3" fill="#714B67" />
        <circle cx="31" cy="39" r="3" fill="#714B67" />
      </svg>
    ),
  },
  {
    label: "Products",
    href: "/products",
    icon: (
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <path d="M24 7L40 16V32L24 41L8 32V16L24 7Z" fill="#A855F7" />
        <path d="M24 7L40 16L24 25L8 16L24 7Z" fill="#FBBF24" />
        <path d="M24 25L40 16V32L24 41V25Z" fill="#714B67" />
      </svg>
    ),
  },
  {
    label: "Inventory",
    href: "/inventory",
    icon: (
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <rect x="8" y="10" width="32" height="9" rx="2.5" fill="#F59E0B" />
        <rect x="8" y="21" width="15" height="17" rx="2.5" fill="#714B67" />
        <rect x="25" y="21" width="15" height="17" rx="2.5" fill="#0EA5E9" />
      </svg>
    ),
  },
  {
    label: "Invoices",
    href: "/invoices",
    icon: (
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <rect x="10" y="7" width="28" height="34" rx="4" fill="#38BDF8" />
        <path d="M18 30L30 18" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="18.5" cy="18.5" r="3" fill="#714B67" />
        <circle cx="29.5" cy="29.5" r="3" fill="#10B981" />
      </svg>
    ),
  },
  {
    label: "Employees",
    href: "/employees",
    icon: (
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <circle cx="19" cy="17" r="6" fill="#714B67" />
        <path d="M8 37C8 30.9 12.9 26 19 26C25.1 26 30 30.9 30 37H8Z" fill="#EC4899" />
        <circle cx="32" cy="19" r="4.5" fill="#0EA5E9" />
        <path d="M27 37C27 32.5 30.1 28.8 34.5 28C37.8 28.5 40 31.8 40 37H27Z" fill="#F59E0B" />
      </svg>
    ),
  },
  {
    label: "Sign In",
    href: "/login",
    icon: (
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <rect x="10" y="20" width="28" height="20" rx="4" fill="#714B67" />
        <path
          d="M16 20V15C16 10.6 19.6 7 24 7C28.4 7 32 10.6 32 15V20"
          stroke="#F59E0B"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="24" cy="30" r="3" fill="#FFFFFF" />
      </svg>
    ),
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "CRM Pipeline",
    detail: "Capture leads, qualify opportunities, and convert won deals.",
  },
  {
    step: "02",
    title: "Sales Orders",
    detail: "Turn quotes into confirmed orders with locked line pricing.",
  },
  {
    step: "03",
    title: "Live Inventory",
    detail: "Reserve stock automatically on confirmation and log movements.",
  },
  {
    step: "04",
    title: "Invoicing",
    detail: "Generate bills from orders and track payments in real time.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Marketing & App Header */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-1 text-2xl font-bold tracking-tight">
            <span className="text-[#714B67]">biz</span>
            <span className="text-slate-400">flow</span>
          </Link>

          <nav
            aria-label="Landing Navigation"
            className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
          >
            <a href="#apps" className="transition-colors hover:text-[#714B67]">
              Apps
            </a>
            <a
              href="#workflow"
              className="transition-colors hover:text-[#714B67]"
            >
              Workflow
            </a>
            <Link
              href="/dashboard"
              className="transition-colors hover:text-[#714B67]"
            >
              Dashboard
            </Link>
            <Link
              href="/employees"
              className="transition-colors hover:text-[#714B67]"
            >
              Team
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <UserCircle2 className="h-4 w-4 text-slate-500" />
              <span className="hidden sm:inline">Sign in</span>
            </Link>

            <Link
              href="/dashboard"
              className="rounded-md bg-[#714B67] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5e3d55]"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white pt-14 pb-10 sm:pt-20 sm:pb-14">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h1 className="font-hand text-4xl leading-tight font-bold tracking-tight text-slate-900 sm:text-6xl sm:leading-[1.15]">
            <span>All your business on </span>
            <span className="relative inline-block px-2">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-1 top-2 -rotate-1 rounded-md bg-amber-400/90"
              />
              <span className="relative">one platform.</span>
            </span>
            <br />
            <span>Simple, efficient, yet </span>
            <span className="relative inline-block">
              <span className="relative">unified!</span>
              <svg
                viewBox="0 0 180 16"
                fill="none"
                aria-hidden="true"
                className="absolute -bottom-1 left-0 w-full text-sky-500"
              >
                <path
                  d="M4 11C52 4 128 3 176 9"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          {/* Hero Action Buttons + Handwritten Note */}
          <div className="relative mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-md bg-[#714B67] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#5e3d55]"
            >
              Start now - It&apos;s free
            </Link>

            <a
              href="#apps"
              className="rounded-md bg-slate-100 px-6 py-3 text-sm font-semibold text-[#714B67] transition-colors hover:bg-slate-200/80"
            >
              Explore all apps
            </a>

            {/* Handwritten Arrow Annotation (desktop) */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden items-start gap-2 md:flex md:absolute md:-right-4 md:top-5 lg:right-8"
            >
              <svg
                viewBox="0 0 60 44"
                fill="none"
                className="h-10 w-12 text-[#714B67]"
              >
                <path
                  d="M6 8C24 6 40 16 46 35M46 35L37 31M46 35L51 26"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="font-hand -rotate-6 text-xl leading-5 font-semibold text-[#714B67]">
                7 core apps
                <br />
                in one place
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Curved Arch Transition + App Grid */}
      <section id="apps" className="relative flex-1 bg-[#F3F4F7] pb-16">
        {/* Top Convex Arch */}
        <div className="w-full overflow-hidden bg-white leading-none">
          <svg
            viewBox="0 0 1440 84"
            preserveAspectRatio="none"
            className="block h-12 w-full sm:h-20"
            aria-hidden="true"
          >
            <path
              d="M0,84 Q720,0 1440,84 L1440,84 L0,84 Z"
              fill="#F3F4F7"
            />
          </svg>
        </div>

        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          {/* Announcement / Status Pill */}
          <div className="-mt-4 flex justify-center sm:-mt-6">
            <Link
              href="/dashboard"
              className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 py-2 text-xs shadow-sm transition-shadow hover:shadow-md sm:gap-3 sm:px-5 sm:text-sm"
            >
              <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span className="font-semibold text-slate-800">
                BizFlow ERP Suite
              </span>
              <span className="hidden text-slate-300 sm:inline">|</span>
              <span className="text-slate-500">
                Next.js App Router &amp; MongoDB Atlas
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#714B67]">
                Launch <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </div>

          {/* Odoo-style App Launcher Grid */}
          <div className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-4 sm:gap-x-8 sm:gap-y-11">
            {APP_TILES.map((app) => (
              <OdooAppTile
                key={app.label}
                label={app.label}
                href={app.href}
                icon={app.icon}
              />
            ))}
          </div>

          {/* Connected ERP Workflow Strip */}
          <div
            id="workflow"
            className="mt-16 rounded-2xl border border-slate-200/80 bg-white/80 p-6 shadow-xs backdrop-blur-xs sm:p-8"
          >
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#714B67]">
                  Connected Architecture
                </p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">
                  One database connecting every department
                </h2>
              </div>
              <Link
                href="/employees"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#714B67] hover:underline"
              >
                <span>Manage team &amp; roles</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-slate-200/70 bg-white p-4"
                >
                  <span className="font-mono text-xs font-semibold text-[#714B67]">
                    {item.step}
                  </span>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
