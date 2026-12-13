"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Database,
  Factory,
  Handshake,
  Layers,
  LifeBuoy,
  Package,
  Repeat,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  TrendingUp,
  Zap,
} from "lucide-react";
import {
  HOME_APP_TILES,
  type HomeAppTileItem,
} from "@/components/home/BizFlowAppCatalog";
import { OdooAppTile } from "@/components/home/OdooAppTile";

type LauncherCategory =
  | "all"
  | "sales"
  | "finance"
  | "operations"
  | "services"
  | "productivity"
  | "website";

const CATEGORY_MAP: Record<Exclude<LauncherCategory, "all">, string[]> = {
  sales: ["crm", "sales", "point-of-sale", "subscriptions"],
  finance: ["accounting", "invoicing", "dashboard"],
  operations: ["products", "inventory", "purchase", "manufacturing"],
  services: ["helpdesk", "project", "timesheets", "planning", "hr"],
  productivity: ["documents", "knowledge", "sign", "discuss", "ai", "studio"],
  website: ["website", "ecommerce", "email-marketing"],
};

const LAUNCHER_TABS: { key: LauncherCategory; label: string }[] = [
  { key: "all", label: "All Apps (24)" },
  { key: "sales", label: "Sales & POS" },
  { key: "finance", label: "Finance" },
  { key: "operations", label: "Inventory & Mfg" },
  { key: "services", label: "Services & HR" },
  { key: "productivity", label: "Docs, AI & Studio" },
  { key: "website", label: "Web & Marketing" },
];

interface FeatureShowcaseTab {
  id: string;
  label: string;
  href: string;
  headline: string;
  description: string;
  bullets: string[];
  badge: string;
  metricA: { label: string; value: string };
  metricB: { label: string; value: string };
  metricC: { label: string; value: string };
  rows: { code: string; name: string; status: string; amount: string }[];
}

const FEATURE_TABS: FeatureShowcaseTab[] = [
  {
    id: "crm",
    label: "CRM & Sales",
    href: "/crm",
    headline: "Turn leads into confirmed orders in one click.",
    description:
      "Manage visual Kanban pipelines, log notes, convert qualified opportunities into CRM Customers, and issue sequential SO-XXXX quotations that reserve warehouse inventory atomically.",
    bullets: [
      "Drag-and-drop Kanban pipeline across 5 deal stages",
      "1-click Lead conversion to Customer + Sales Quotation",
      "Automatic stock reservation when orders are confirmed",
    ],
    badge: "CRM -> Sales Sync",
    metricA: { label: "Open Pipeline", value: "$148,500" },
    metricB: { label: "Win Rate", value: "42%" },
    metricC: { label: "Orders Reserved", value: "19 Active" },
    rows: [
      { code: "SO-0048", name: "Northstar Logistics", status: "Confirmed", amount: "$14,200" },
      { code: "SO-0047", name: "Meridian Retail", status: "Fulfilled", amount: "$8,640" },
      { code: "SO-0046", name: "Apex BioLabs", status: "Quotation", amount: "$22,100" },
    ],
  },
  {
    id: "accounting",
    label: "Accounting",
    href: "/accounting",
    headline: "Real-time journals, vendor bills, and cash reconciliation.",
    description:
      "Track Customer Invoices and Vendor Bills side by side with aged receivable charts, Chart of Accounts management, CSV P&L exports, and live Bank & Cash treasury statements.",
    bullets: [
      "2x2 journal overview for Invoices, Bills, Bank & Cash",
      "Partial & full payment registration updating live balances",
      "Exportable Chart of Accounts and P&L statements",
    ],
    badge: "Double-Entry Ledger",
    metricA: { label: "Receivables Paid", value: "$94,320" },
    metricB: { label: "Bank Balance", value: "$182,450" },
    metricC: { label: "Vendor Bills", value: "6 Posted" },
    rows: [
      { code: "INV-0031", name: "Summit Health Corp", status: "Paid", amount: "$6,400" },
      { code: "BILL/2026/0014", name: "Pacific Components", status: "Partial", amount: "$3,150" },
      { code: "BNK-902", name: "POS Cash Settlement", status: "Reconciled", amount: "+$2,180" },
    ],
  },
  {
    id: "pos",
    label: "Point of Sale",
    href: "/pos",
    headline: "Fast counter checkout connected straight to Stock & Cash.",
    description:
      "Open register shifts with cash floats, ring up SKU tiles with discounts and tax calculations, accept cash or card payments, print thermal receipts, and auto-post ledger inflows.",
    bullets: [
      "Live SKU search and category filter tiles",
      "Real-time stock validation and outbound StockMovements",
      "Automatic cash/bank journal transactions on checkout",
    ],
    badge: "POS -> Inventory -> Cash",
    metricA: { label: "Session Sales", value: "$4,820" },
    metricB: { label: "Receipts Issued", value: "38 Today" },
    metricC: { label: "Avg Ticket", value: "$126.84" },
    rows: [
      { code: "POS-0118", name: "Walk-in Customer", status: "Cash · Paid", amount: "$245.00" },
      { code: "POS-0117", name: "Studio Partner", status: "Card · Paid", amount: "$890.00" },
      { code: "POS-SES-0009", name: "Main Counter Shift", status: "Open", amount: "$100 Float" },
    ],
  },
  {
    id: "supply",
    label: "Purchase & Mfg",
    href: "/manufacturing",
    headline: "From raw materials and BOMs to finished goods.",
    description:
      "Source inventory via Vendor RFQs (PO-XXXX), receive shipments directly into stock, convert BOMs into Manufacturing Orders (MO-XXXX), and generate linked Vendor Bills cleanly.",
    bullets: [
      "1-click Receive Products logging inventory restocks",
      "Multi-component Bills of Materials with shortage alerts",
      "Atomic component consumption & finished-goods production",
    ],
    badge: "BOM -> MO -> Stock",
    metricA: { label: "Active MOs", value: "7 In Floor" },
    metricB: { label: "Open RFQs", value: "5 Pending" },
    metricC: { label: "On-Time Fill", value: "98.4%" },
    rows: [
      { code: "MO-0019", name: "Ergo Standing Desk", status: "In Progress", amount: "12 Units" },
      { code: "PO-0024", name: "SteelFrame Supply", status: "Received", amount: "$5,900" },
      { code: "BOM-0006", name: "Pro Workstation Kit", status: "Active", amount: "4 Parts" },
    ],
  },
  {
    id: "services",
    label: "Subscriptions & Support",
    href: "/subscriptions",
    headline: "Grow recurring MRR while keeping SLAs green.",
    description:
      "Manage monthly, quarterly, and annual contracts with 1-click renewal invoice billing, alongside a Kanban Helpdesk board tracking SLA deadlines and Sales Order history.",
    bullets: [
      "Live MRR / ARR telemetry across active customer plans",
      "1-click Generate Renewal Invoice synced with Invoicing",
      "SLA breach detection & comment threads in Helpdesk",
    ],
    badge: "Recurring + SLA Ops",
    metricA: { label: "Active MRR", value: "$24,600" },
    metricB: { label: "Annual Run Rate", value: "$295.2k" },
    metricC: { label: "SLA Compliance", value: "96.8%" },
    rows: [
      { code: "SUB-0012", name: "Vanguard Cloud Plan", status: "Active · Monthly", amount: "$3,200/mo" },
      { code: "TKT-0041", name: "Onboarding Seat Sync", status: "In Progress", amount: "SLA 3h" },
      { code: "INV-0034", name: "Renewal Auto-Billed", status: "Sent", amount: "$3,520" },
    ],
  },
];

const INDUSTRY_PACKS = [
  {
    id: "retail",
    title: "Retail & Omnichannel Storefront",
    summary:
      "Unify physical counter registers (/pos) with your public online Storefront (/shop) using one real-time Inventory pool.",
    stat: "Zero overselling across online & store channels",
    icon: Store,
    apps: [
      { label: "Point of Sale", href: "/pos" },
      { label: "Public Storefront", href: "/shop" },
      { label: "Website CMS", href: "/website" },
      { label: "Inventory", href: "/inventory" },
    ],
  },
  {
    id: "manufacturing",
    title: "Wholesale & Manufacturing",
    summary:
      "Plan production with multi-component BOMs, replenish raw parts from vendors, and fulfill B2B sales orders on schedule.",
    stat: "Full traceability on every StockMovement",
    icon: Factory,
    apps: [
      { label: "Manufacturing", href: "/manufacturing" },
      { label: "Purchase", href: "/purchase" },
      { label: "Products", href: "/products" },
      { label: "Accounting", href: "/accounting" },
    ],
  },
  {
    id: "saas",
    title: "SaaS & Recurring Contracts",
    summary:
      "Track pipeline conversion in CRM, onboard recurring accounts in Subscriptions, and issue renewal invoices automatically.",
    stat: "Instant MRR/ARR rollups & renewal billing",
    icon: Repeat,
    apps: [
      { label: "Subscriptions", href: "/subscriptions" },
      { label: "CRM", href: "/crm" },
      { label: "Invoices", href: "/invoices" },
      { label: "Dashboard", href: "/dashboard" },
    ],
  },
  {
    id: "services",
    title: "B2B Services & Support Teams",
    summary:
      "Resolve customer tickets with SLA prioritization, link cases directly to Sales Orders, and coordinate team permissions.",
    stat: "Shared customer context across every team",
    icon: LifeBuoy,
    apps: [
      { label: "Helpdesk", href: "/helpdesk" },
      { label: "Sales", href: "/sales" },
      { label: "Employees", href: "/employees" },
      { label: "CRM", href: "/crm" },
    ],
  },
] as const;

const TESTIMONIALS = [
  {
    quote:
      "Moving CRM, Inventory, and Accounting onto BizFlow removed four spreadsheets overnight. Confirming a sales order reserves warehouse stock before our billing team even blinks.",
    author: "Elena Rostova",
    role: "VP Operations, Northstar Supply",
    metric: "68% faster order-to-cash",
    initials: "ER",
  },
  {
    quote:
      "Our showroom POS and online Storefront share the exact same product quantities and pricing. End-of-day cash reconciliation goes straight into the ledger.",
    author: "Marcus Vance",
    role: "Founder, Meridian Retail Group",
    metric: "100% live stock accuracy",
    initials: "MV",
  },
  {
    quote:
      "Having recurring Subscriptions generate real customer invoices while our Helpdesk agents see the linked order status transformed customer renewals.",
    author: "Priya Nair",
    role: "Head of Finance, Vanguard Systems",
    metric: "3.2x faster month-end close",
    initials: "PN",
  },
] as const;

export function OdooInspiredHomepage() {
  const [launcherCategory, setLauncherCategory] =
    useState<LauncherCategory>("all");
  const [activeFeatureId, setActiveFeatureId] = useState<string>(
    FEATURE_TABS[0].id
  );
  const [unifiedMode, setUnifiedMode] = useState<boolean>(true);
  const [activeIndustryId, setActiveIndustryId] = useState<string>(
    INDUSTRY_PACKS[0].id
  );
  const [usersCount, setUsersCount] = useState<number>(12);
  const [annualBilling, setAnnualBilling] = useState<boolean>(true);

  const visibleTiles: HomeAppTileItem[] = useMemo(() => {
    if (launcherCategory === "all") return HOME_APP_TILES;
    const ids = new Set(CATEGORY_MAP[launcherCategory]);
    return HOME_APP_TILES.filter((tile) => ids.has(tile.id));
  }, [launcherCategory]);

  const activeFeature = useMemo(
    () =>
      FEATURE_TABS.find((t) => t.id === activeFeatureId) ?? FEATURE_TABS[0],
    [activeFeatureId]
  );

  const activeIndustry = useMemo(
    () =>
      INDUSTRY_PACKS.find((i) => i.id === activeIndustryId) ?? INDUSTRY_PACKS[0],
    [activeIndustryId]
  );

  const standardPerUser = annualBilling ? 19 : 24;
  const customPerUser = annualBilling ? 29 : 36;

  return (
    <>
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-white pt-12 pb-10 sm:pt-18 sm:pb-14">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 bf-animate-fade-up">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#714B67]/15 bg-[#F7F1F5] px-3.5 py-1 text-xs font-semibold text-[#714B67]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Open Guest Preview · Explore Every ERP App Instantly</span>
          </div>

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
            BizFlow connects CRM, Sales, Point of Sale, Storefront, Inventory,
            Purchase, Manufacturing, Accounting, Subscriptions, and Helpdesk in
            one cohesive MongoDB workspace.
          </p>

          {/* Hero CTAs + Handwritten Arrow */}
          <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-lg bg-[#714B67] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#5e3d55]"
            >
              Start now - It&apos;s free
            </Link>

            <a
              href="#apps"
              className="rounded-lg bg-slate-100 px-6 py-3 text-sm font-semibold text-[#714B67] transition-colors hover:bg-slate-200/80"
            >
              Explore all apps
            </a>

            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-[#714B67]/35 hover:text-[#714B67]"
            >
              <Store className="h-4 w-4 text-[#714B67]" />
              <span>Visit Storefront</span>
            </Link>

            <div
              aria-hidden="true"
              className="pointer-events-none hidden items-start gap-2 lg:absolute lg:top-5 lg:-right-2 lg:flex"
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
                No login needed
                <br />
                to browse!
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CURVED ARCH + 24-APP LAUNCHER GRID */}
      <section
        id="apps"
        className="relative bg-[#F3F4F7] pb-18"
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

        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          {/* Top Status Pill */}
          <div className="-mt-3 flex justify-center sm:-mt-5">
            <Link
              href="/dashboard"
              className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 py-2 text-xs shadow-xs transition-shadow hover:shadow-md sm:gap-3 sm:px-5 sm:text-sm"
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

          {/* Interactive App Category Filter Pills */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {LAUNCHER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setLauncherCategory(tab.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  launcherCategory === tab.key
                    ? "bg-[#714B67] text-white shadow-xs"
                    : "border border-slate-200/80 bg-white text-slate-600 hover:border-[#714B67]/30 hover:text-[#714B67]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Responsive Odoo App Launcher Grid */}
          <div className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 sm:gap-x-8 sm:gap-y-10 md:grid-cols-4 lg:grid-cols-6">
            {visibleTiles.map((app) => (
              <OdooAppTile
                key={app.id}
                label={app.label}
                href={app.href}
                icon={app.icon}
              />
            ))}
          </div>

          {/* Bottom Launcher Bar (Matches Reference Screenshot Toggle + View All) */}
          <div className="mx-auto mt-14 flex w-full max-w-4xl flex-wrap items-center justify-between gap-4 border-t border-slate-200/70 pt-6 text-sm text-slate-600">
            <a
              href="#productivity"
              onClick={() => setUnifiedMode((prev) => !prev)}
              className="group inline-flex items-center gap-3 text-sm font-medium text-slate-500 transition-colors hover:text-[#714B67]"
            >
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
                  unifiedMode
                    ? "border-[#714B67] bg-[#714B67]"
                    : "border-slate-300 bg-slate-900"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    unifiedMode ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </span>
              <span>
                {unifiedMode ? "With BizFlow ERP" : "Imagine without BizFlow"}
              </span>
            </a>

            <Link
              href="/apps"
              className="inline-flex items-center gap-2 font-semibold text-[#714B67] transition-colors hover:text-[#5e3d55]"
            >
              <span>View all Apps</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 3. LEVEL UP YOUR QUALITY OF WORK (Interactive Live Mockup Showcase) */}
      <section id="features" className="bg-white py-18 sm:py-22">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="font-hand text-4xl font-bold text-slate-900 sm:text-5xl">
              Level up your{" "}
              <span className="text-[#714B67]">quality of work</span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-500 sm:text-base">
              Switch between departments to preview how BizFlow brings CRM,
              Inventory, POS, Accounting, and Subscriptions together in one fast
              interface.
            </p>
          </div>

          {/* Interactive Workflow Tabs */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {FEATURE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFeatureId(tab.id)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  activeFeatureId === tab.id
                    ? "bg-[#714B67] text-white shadow-sm"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/60 hover:text-[#714B67]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Interactive Split Showcase */}
          <div className="mt-10 grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#714B67]/20 bg-[#F7F1F5] px-3 py-1 text-xs font-semibold text-[#714B67]">
                <Layers className="h-3.5 w-3.5" />
                {activeFeature.badge}
              </span>
              <h3 className="text-2xl font-bold tracking-tight text-slate-900">
                {activeFeature.headline}
              </h3>
              <p className="text-sm leading-relaxed text-slate-600">
                {activeFeature.description}
              </p>

              <ul className="space-y-2.5 pt-1">
                {activeFeature.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2.5 text-sm text-slate-700"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Link
                  href={activeFeature.href}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#714B67] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5e3d55]"
                >
                  <span>Open {activeFeature.label} Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Stylized Original BizFlow UI Preview Window */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F6F7FB] shadow-[0_20px_50px_rgba(15,23,42,0.08)]">
                <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  </div>
                  <span className="rounded-md bg-slate-100 px-3 py-1 font-mono text-[11px] text-slate-500">
                    bizflow-erp{activeFeature.href}
                  </span>
                  <span className="rounded-full bg-[#F7F1F5] px-2.5 py-0.5 text-[10px] font-semibold text-[#714B67]">
                    Live Sync
                  </span>
                </div>

                <div className="space-y-4 p-5">
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      activeFeature.metricA,
                      activeFeature.metricB,
                      activeFeature.metricC,
                    ].map((m) => (
                      <div
                        key={m.label}
                        className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs"
                      >
                        <p className="text-[11px] font-medium text-slate-500">
                          {m.label}
                        </p>
                        <p className="mt-1 text-base font-bold text-slate-900 sm:text-lg">
                          {m.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <span>Reference &amp; Partner</span>
                      <span>Status / Value</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {activeFeature.rows.map((row) => (
                        <div
                          key={row.code}
                          className="flex items-center justify-between px-4 py-3 text-xs"
                        >
                          <div>
                            <span className="font-mono font-semibold text-[#714B67]">
                              {row.code}
                            </span>
                            <p className="font-medium text-slate-700">
                              {row.name}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                              {row.status}
                            </span>
                            <p className="mt-0.5 font-semibold text-slate-900">
                              {row.amount}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. OPTIMIZED FOR PRODUCTIVITY (Without vs With BizFlow Comparison) */}
      <section
        id="productivity"
        className="border-y border-slate-200/70 bg-[#F6F7FB] py-18 sm:py-22"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="font-hand text-4xl font-bold text-slate-900 sm:text-5xl">
              Optimized for{" "}
              <span className="relative inline-block px-1">
                <span className="relative">productivity</span>
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-1 h-2 rounded bg-teal-300/60"
                />
              </span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-500 sm:text-base">
              Replace fragmented tools and manual CSV imports with one seamless
              operational pipeline.
            </p>

            {/* Interactive Comparison Toggle */}
            <div className="mt-6 inline-flex rounded-full border border-slate-200 bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setUnifiedMode(false)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                  !unifiedMode
                    ? "bg-rose-50 text-rose-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Without BizFlow
              </button>
              <button
                type="button"
                onClick={() => setUnifiedMode(true)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                  unifiedMode
                    ? "bg-[#714B67] text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                With BizFlow
              </button>
            </div>
          </div>

          <div className="mt-10 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
            {unifiedMode ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    step: "01",
                    title: "CRM & Storefront",
                    text: "Leads & online buyers flow automatically into shared Customer profiles.",
                    icon: Handshake,
                  },
                  {
                    step: "02",
                    title: "Sales & Stock Reserve",
                    text: "Confirmed orders atomically reserve warehouse inventory—no manual checks.",
                    icon: Package,
                  },
                  {
                    step: "03",
                    title: "POS, Purchase & Mfg",
                    text: "Every counter sale, vendor receipt, or BOM production writes immutable stock logs.",
                    icon: ShoppingCart,
                  },
                  {
                    step: "04",
                    title: "Invoices & Ledger",
                    text: "Payments and renewals reconcile directly into Bank & Cash journals.",
                    icon: BarChart3,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.step}
                      className="rounded-xl border border-[#714B67]/15 bg-[#F7F1F5]/45 p-5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#714B67]">
                          STEP {item.step}
                        </span>
                        <Icon className="h-4 w-4 text-[#714B67]" />
                      </div>
                      <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {item.text}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    title: "Disconnected CRM Tool",
                    issue: "Sales reps export spreadsheets to email to billing.",
                  },
                  {
                    title: "Out-of-Sync Warehouse",
                    issue: "Online storefront sells out-of-stock SKUs twice.",
                  },
                  {
                    title: "Delayed Accounting CSVs",
                    issue: "POS cash drawer totals re-typed manually every night.",
                  },
                  {
                    title: "Blind Support Queue",
                    issue: "Agents have zero visibility into recent Sales Orders.",
                  },
                ].map((pain) => (
                  <div
                    key={pain.title}
                    className="rounded-xl border border-rose-200 bg-rose-50/60 p-5"
                  >
                    <span className="inline-block rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                      Siloed Software
                    </span>
                    <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                      {pain.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {pain.issue}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-8 grid gap-5 border-t border-slate-100 pt-7 md:grid-cols-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F7F1F5] text-[#714B67]">
                  <Database className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    Single MongoDB Source of Truth
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Every customer, SKU, order, stock movement, and ledger line
                    lives together.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Zap className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    Atomic Business Workflows
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Transactions guard stock reservations, BOM consumption, and
                    invoice payments.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    Open Guest Explorer + RBAC
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Visitors browse every module freely while write actions
                    enforce role permissions.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. INDUSTRIES & APP BUNDLES */}
      <section id="industries" className="bg-white py-18 sm:py-22">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="font-hand text-4xl font-bold text-slate-900 sm:text-5xl">
              Built for <span className="text-[#714B67]">every team</span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-500 sm:text-base">
              Choose an industry workflow to jump directly into its connected
              BizFlow applications.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-4">
            {INDUSTRY_PACKS.map((pack) => {
              const Icon = pack.icon;
              const isSelected = pack.id === activeIndustry.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => setActiveIndustryId(pack.id)}
                  className={`rounded-2xl border p-5 text-left transition-all ${
                    isSelected
                      ? "border-[#714B67] bg-[#F7F1F5]/75 shadow-sm"
                      : "border-slate-200/80 bg-white hover:border-[#714B67]/35"
                  }`}
                >
                  <div
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
                      isSelected
                        ? "bg-[#714B67] text-white"
                        : "bg-[#F7F1F5] text-[#714B67]"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">
                    {pack.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {pack.stat}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="mt-6 rounded-2xl border border-slate-200/80 bg-[#F6F7FB] p-6 sm:flex sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#714B67]">
                Recommended Stack · {activeIndustry.title}
              </p>
              <p className="mt-1.5 text-sm text-slate-700">
                {activeIndustry.summary}
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 sm:mt-0">
              {activeIndustry.apps.map((app) => (
                <Link
                  key={app.href}
                  href={app.href}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:border-[#714B67] hover:text-[#714B67]"
                >
                  <span>{app.label}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. SOCIAL PROOF & TESTIMONIALS */}
      <section className="border-t border-slate-200/70 bg-[#F6F7FB] py-18">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="font-hand text-4xl font-bold text-slate-900 sm:text-5xl">
              Trusted by growing <span className="text-[#714B67]">operators</span>
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
              Teams run daily operations across Sales, Inventory, POS, and
              Finance on one shared BizFlow architecture.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {TESTIMONIALS.map((item) => (
              <div
                key={item.author}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs"
              >
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <TrendingUp className="h-3 w-3" />
                    {item.metric}
                  </span>
                  <p className="mt-4 text-sm leading-relaxed text-slate-700">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>

                <div className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F7F1F5] text-xs font-bold text-[#714B67]">
                    {item.initials}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {item.author}
                    </p>
                    <p className="text-[11px] text-slate-500">{item.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. INTERACTIVE PRICING CALCULATOR */}
      <section id="pricing" className="bg-white py-18 sm:py-22">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="font-hand text-4xl font-bold text-slate-900 sm:text-5xl">
              Simple, transparent <span className="text-[#714B67]">pricing</span>
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
              Start free with instant Guest browsing, or estimate monthly team
              seats with every BizFlow app included.
            </p>

            {/* Users Slider & Billing Cycle Toggle */}
            <div className="mx-auto mt-8 flex max-w-2xl flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-[#F6F7FB] p-4 sm:flex-row sm:px-6">
              <div className="w-full flex-1 text-left">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Team Users</span>
                  <span className="rounded-md bg-[#714B67] px-2 py-0.5 text-white">
                    {usersCount} {usersCount === 1 ? "user" : "users"}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={usersCount}
                  onChange={(e) => setUsersCount(Number(e.target.value))}
                  aria-label="Number of users"
                  className="mt-2 w-full accent-[#714B67]"
                />
              </div>

              <div className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setAnnualBilling(true)}
                  className={`rounded-lg px-3 py-1.5 transition-colors ${
                    annualBilling
                      ? "bg-[#714B67] text-white"
                      : "text-slate-600"
                  }`}
                >
                  Yearly (Save 20%)
                </button>
                <button
                  type="button"
                  onClick={() => setAnnualBilling(false)}
                  className={`rounded-lg px-3 py-1.5 transition-colors ${
                    !annualBilling
                      ? "bg-[#714B67] text-white"
                      : "text-slate-600"
                  }`}
                >
                  Monthly
                </button>
              </div>
            </div>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {/* Plan 1: One App Free */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6">
              <div>
                <p className="text-sm font-bold text-slate-900">One App Free</p>
                <p className="mt-1 text-xs text-slate-500">
                  Ideal for small teams testing one live workflow.
                </p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-slate-900">$0</span>
                  <span className="text-xs text-slate-500">/ forever</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs text-slate-600">
                  {[
                    "Unlimited guest preview across modules",
                    "One primary ERP app for unlimited users",
                    "Cloud MongoDB persistence included",
                  ].map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/dashboard"
                className="mt-8 block w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-center text-xs font-semibold text-slate-800 transition-colors hover:border-[#714B67]/40 hover:text-[#714B67]"
              >
                Explore Free Workspace
              </Link>
            </div>

            {/* Plan 2: Standard */}
            <div className="relative flex flex-col justify-between rounded-2xl border-2 border-[#714B67] bg-white p-6 shadow-md">
              <span className="absolute -top-3 right-5 rounded-full bg-[#714B67] px-3 py-0.5 text-[11px] font-semibold text-white">
                Most Popular
              </span>
              <div>
                <p className="text-sm font-bold text-[#714B67]">Standard</p>
                <p className="mt-1 text-xs text-slate-500">
                  Every integrated BizFlow module included.
                </p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-slate-900">
                    ${standardPerUser * usersCount}
                  </span>
                  <span className="text-xs text-slate-500">
                    / month ({usersCount} seats · ${standardPerUser}/user)
                  </span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs text-slate-700">
                  {[
                    "All 24 BizFlow apps unlocked",
                    "CRM, Sales, POS, Storefront & Accounting",
                    "Purchase, Manufacturing & Subscriptions",
                    "Automatic inventory & ledger sync",
                  ].map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/dashboard"
                className="mt-8 block w-full rounded-xl bg-[#714B67] py-2.5 text-center text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#5e3d55]"
              >
                Start Now — Free Guest Demo
              </Link>
            </div>

            {/* Plan 3: Custom */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6">
              <div>
                <p className="text-sm font-bold text-slate-900">Custom</p>
                <p className="mt-1 text-xs text-slate-500">
                  Multi-company governance and custom workflows.
                </p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-slate-900">
                    ${customPerUser * usersCount}
                  </span>
                  <span className="text-xs text-slate-500">
                    / month ({usersCount} seats · ${customPerUser}/user)
                  </span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs text-slate-600">
                  {[
                    "Everything in Standard",
                    "Granular RBAC (Admin, Sales, Warehouse, Accountant)",
                    "Dedicated API & External Storefront integration",
                    "Priority Helpdesk SLA policies",
                  ].map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/login"
                className="mt-8 block w-full rounded-xl border border-slate-200 bg-white py-2.5 text-center text-xs font-semibold text-[#714B67] transition-colors hover:bg-[#F7F1F5]"
              >
                Sign In to Admin Setup
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. FINAL CONVERSION CTA */}
      <section className="border-t border-slate-200/70 bg-[#F3F4F7] py-16 text-center">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <h2 className="font-hand text-4xl font-bold text-slate-900 sm:text-5xl">
            Unleash your{" "}
            <span className="text-[#714B67]">growth potential</span>
          </h2>
          <p className="mt-3 text-sm text-slate-600">
            Jump straight into any workspace in Guest Explorer mode, or sign in
            with your company account to manage live records.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-[#714B67] px-7 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#5e3d55]"
            >
              <span>Start now - It&apos;s free</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/apps"
              className="rounded-lg border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-[#714B67]/40 hover:text-[#714B67]"
            >
              View all 24 apps
            </Link>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            No credit card required &middot; Instant guest access
          </p>
        </div>
      </section>
    </>
  );
}
