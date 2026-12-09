import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HOME_APP_TILES } from "@/components/home/BizFlowAppCatalog";
import { BizFlowHubFooter } from "@/components/home/BizFlowHubFooter";
import { BizFlowHubHeader } from "@/components/home/BizFlowHubHeader";
import { OdooAppTile } from "@/components/home/OdooAppTile";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "CRM & Storefront",
    detail:
      "Capture pipeline deals or receive online orders directly from your live Storefront.",
  },
  {
    step: "02",
    title: "Sales & Subscriptions",
    detail:
      "Confirm sales orders with atomic stock reservation and bill recurring plans.",
  },
  {
    step: "03",
    title: "Purchase, Mfg & POS",
    detail:
      "Replenish stock from vendors, run bills of materials, and check out via counter POS.",
  },
  {
    step: "04",
    title: "Accounting & Helpdesk",
    detail:
      "Reconcile invoices, vendor bills, cash/bank journals, and SLA support tickets.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      {/* Top BizFlow Marketing & App Header */}
      <BizFlowHubHeader activePath="/" />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white pt-12 pb-8 sm:pt-16 sm:pb-12">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h1 className="font-hand text-4xl leading-tight font-bold tracking-tight text-slate-900 sm:text-6xl sm:leading-[1.15]">
            <span>All your business on </span>
            <span className="relative inline-block px-2">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-2 bottom-1 -rotate-1 rounded-md bg-amber-400/90"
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

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-500 sm:text-base">
            Run CRM, Sales, Point of Sale, Storefront, Purchase, Manufacturing,
            Inventory, Accounting, Subscriptions, and Support from one shared
            MongoDB-backed workspace.
          </p>

          {/* Hero Action Buttons + Handwritten Note */}
          <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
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
              className="pointer-events-none hidden items-start gap-2 md:absolute md:top-5 md:-right-4 md:flex lg:right-8"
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
                All ERP apps
                <br />
                in one place
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Curved Arch Transition into Light Grey Odoo App Hub */}
      <main
        id="apps"
        className="relative flex flex-1 flex-col bg-[#F3F4F7] pb-16"
      >
        <div className="w-full overflow-hidden bg-white leading-none">
          <svg
            viewBox="0 0 1440 84"
            preserveAspectRatio="none"
            className="block h-10 w-full sm:h-16"
            aria-hidden="true"
          >
            <path
              d="M0,84 Q720,0 1440,84 L1440,84 L0,84 Z"
              fill="#F3F4F7"
            />
          </svg>
        </div>

        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between px-4 sm:px-6">
          <div>
            {/* Top Status Pill */}
            <div className="-mt-3 flex justify-center sm:-mt-5">
              <Link
                href="/dashboard"
                className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 py-2 text-xs shadow-xs sm:gap-3 sm:px-5 sm:text-sm"
              >
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span className="font-semibold text-slate-800">
                  BizFlow ERP Suite
                </span>
                <span className="hidden text-slate-300 sm:inline">|</span>
                <span className="text-slate-500">
                  Unified Operations Workspace
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#714B67]">
                  Launch <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </div>

            {/* 24-App Odoo-Inspired Responsive Grid (4x6 desktop) */}
            <div className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-x-6 gap-y-8 sm:mt-12 sm:grid-cols-3 sm:gap-x-8 sm:gap-y-10 md:grid-cols-4 lg:grid-cols-6">
              {HOME_APP_TILES.map((app) => (
                <OdooAppTile
                  key={app.id}
                  label={app.label}
                  href={app.href}
                  icon={app.icon}
                />
              ))}
            </div>
          </div>

          {/* Connected ERP Workflow Strip */}
          <div
            id="workflow"
            className="mt-14 rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-xs backdrop-blur-xs sm:p-8"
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
                href="/shop"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#714B67] hover:underline"
              >
                <span>Open Public Storefront</span>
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

          {/* Subtle Bottom Bar with View all Apps Link */}
          <div className="mx-auto mt-10 flex w-full max-w-4xl flex-wrap items-center justify-between gap-4 border-t border-slate-200/70 pt-6 text-sm text-slate-600">
            <span className="font-medium text-slate-500">
              All your business on{" "}
              <span className="font-semibold text-[#714B67]">BizFlow</span>
            </span>

            <Link
              href="/apps"
              className="inline-flex items-center gap-2 font-semibold text-[#714B67] transition-colors hover:text-[#5e3d55]"
            >
              <span>View all Apps</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </main>

      {/* Dark BizFlow Footer */}
      <BizFlowHubFooter />
    </div>
  );
}
