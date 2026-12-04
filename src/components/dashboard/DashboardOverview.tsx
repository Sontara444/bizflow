"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  Handshake,
  Package,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Users,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/format";
import type { LeadStage } from "@/modules/crm/crm.types";
import type { DashboardSummaryDTO } from "@/modules/dashboard/dashboard.types";
import {
  ROLE_LABELS,
  type EmployeeDTO,
} from "@/modules/employees/employee.types";
import { INVOICE_STATUS_LABELS } from "@/modules/invoices/invoice.types";

interface DashboardOverviewProps {
  currentUser: EmployeeDTO;
  initialSummary: DashboardSummaryDTO;
}

const STAGE_BAR_COLORS: Record<LeadStage, string> = {
  new: "bg-slate-400",
  qualified: "bg-sky-500",
  proposal: "bg-amber-500",
  won: "bg-emerald-500",
  lost: "bg-rose-400",
};

const ACTIVITY_ICONS = {
  order: ShoppingCart,
  invoice: FileText,
  payment: CreditCard,
  stock: Warehouse,
} as const;

export function DashboardOverview({
  currentUser,
  initialSummary,
}: DashboardOverviewProps) {
  const router = useRouter();
  const [summary, setSummary] = useState<DashboardSummaryDTO>(initialSummary);
  const [seeding, setSeeding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const maxPipelineStageValue = Math.max(
    1,
    ...summary.pipelineByStage.map((s) => s.valueCents)
  );

  const totalBilledCents =
    summary.kpis.collectedRevenueCents +
    summary.kpis.outstandingReceivablesCents;
  const collectionRatePercent =
    totalBilledCents > 0
      ? Math.round(
          (summary.kpis.collectedRevenueCents / totalBilledCents) * 100
        )
      : 0;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const data = (await res.json()) as {
        summary?: DashboardSummaryDTO;
        error?: string;
      };
      if (!res.ok || !data.summary) {
        toast.error(data.error ?? "Failed to refresh metrics.");
        return;
      }
      setSummary(data.summary);
      router.refresh();
      toast.success("Dashboard metrics refreshed.");
    } catch {
      toast.error("Unable to refresh dashboard.");
    } finally {
      setRefreshing(false);
    }
  };

  const handleSeedDemoData = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/dashboard/seed", { method: "POST" });
      const data = (await res.json()) as {
        summary?: DashboardSummaryDTO;
        error?: string;
      };

      if (!res.ok || !data.summary) {
        toast.error(data.error ?? "Failed to populate sample data.");
        return;
      }

      setSummary(data.summary);
      toast.success("Sample ERP data populated across all modules!");
      router.refresh();
    } catch {
      toast.error("Network error while seeding sample data.");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Welcome back, {currentUser.name}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {ROLE_LABELS[currentUser.role]} &middot; {currentUser.department}{" "}
            &middot; Live metrics across all 7 BizFlow apps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-slate-500 ${
                refreshing ? "animate-spin" : ""
              }`}
            />
            <span>Refresh</span>
          </button>
          <Link
            href="/crm"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Handshake className="h-3.5 w-3.5 text-[#714B67]" />
            <span>CRM</span>
          </Link>
          <Link
            href="/sales"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ShoppingCart className="h-3.5 w-3.5 text-amber-600" />
            <span>Sales</span>
          </Link>
          <Link
            href="/products"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Package className="h-3.5 w-3.5 text-emerald-600" />
            <span>Products</span>
          </Link>
          <Link
            href="/invoices"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-3.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Invoices</span>
          </Link>
        </div>
      </div>

      {/* Empty Workspace Onboarding Card (Admin only) */}
      {summary.isWorkspaceEmpty && currentUser.role === "admin" && (
        <div className="flex flex-col gap-4 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#714B67] text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Your BizFlow workspace is brand new
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                Start adding real products and CRM deals, or load a sample
                starter dataset (4 SKUs, 5 CRM leads, 2 Sales Orders, and 2
                Invoices) to explore how every module connects.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedDemoData()}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#714B67] px-4 text-xs font-semibold text-white shadow-xs hover:bg-[#5E3D55] disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{seeding ? "Loading Sample Data..." : "Load Sample Data"}</span>
          </button>
        </div>
      )}

      {/* 4 Interactive Executive KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/invoices"
          className="group rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#714B67]/30 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Collected Revenue
            </span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {formatCurrency(summary.kpis.collectedRevenueCents)}
          </p>
          <div className="mt-2 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>
                {formatCurrency(summary.kpis.outstandingReceivablesCents)} due
              </span>
              <span className="font-medium text-emerald-700">
                {collectionRatePercent}% collected
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${collectionRatePercent}%` }}
              />
            </div>
          </div>
        </Link>

        <Link
          href="/crm"
          className="group rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#714B67]/30 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Open CRM Pipeline
            </span>
            <TrendingUp className="h-4 w-4 text-[#714B67]" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {formatCurrency(summary.kpis.openPipelineValueCents)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {summary.kpis.openDealsCount} open deal(s) &middot;{" "}
            {summary.kpis.wonDealsCount} won
          </p>
        </Link>

        <Link
          href="/sales"
          className="group rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#714B67]/30 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Confirmed Orders
            </span>
            <ShoppingCart className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {summary.kpis.confirmedOrdersCount}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {summary.kpis.fulfilledOrdersCount} fulfilled &middot;{" "}
            {summary.kpis.totalCustomersCount} customer(s)
          </p>
        </Link>

        <Link
          href="/inventory"
          className="group rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#714B67]/30 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Low Stock Alerts
            </span>
            <AlertTriangle
              className={`h-4 w-4 ${
                summary.kpis.lowStockCount > 0
                  ? "text-rose-500"
                  : "text-emerald-600"
              }`}
            />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {summary.kpis.lowStockCount}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {summary.kpis.activeProductsCount} active SKUs &middot;{" "}
            {summary.kpis.activeEmployeesCount} active staff
          </p>
        </Link>
      </div>

      {/* Middle Analytics Grid: CRM Funnel + Sales Breakdown */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                CRM Pipeline by Stage
              </h3>
              <p className="text-xs text-slate-500">
                Deal counts and estimated value across stages
              </p>
            </div>
            <Link
              href="/crm"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#714B67] hover:underline"
            >
              <span>Open CRM</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-5 space-y-3.5">
            {summary.pipelineByStage.map((row) => {
              const widthPercent =
                row.valueCents > 0
                  ? Math.max(
                      6,
                      Math.round((row.valueCents / maxPipelineStageValue) * 100)
                    )
                  : 0;

              return (
                <div key={row.stage} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {row.label}{" "}
                      <span className="text-slate-400">({row.count})</span>
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(row.valueCents)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        STAGE_BAR_COLORS[row.stage]
                      }`}
                      style={{ width: `${widthPercent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Order Lifecycle
              </h3>
              <Link
                href="/sales"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#714B67] hover:underline"
              >
                <span>Open Sales</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3">
                <p className="text-xs text-slate-500">Quotations</p>
                <p className="mt-1 text-xl font-semibold text-slate-900">
                  {summary.ordersByStatus.quotation}
                </p>
              </div>
              <div className="rounded-lg border border-amber-200/70 bg-amber-50/60 p-3">
                <p className="text-xs text-amber-700">Confirmed</p>
                <p className="mt-1 text-xl font-semibold text-amber-900">
                  {summary.ordersByStatus.confirmed}
                </p>
              </div>
              <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/60 p-3">
                <p className="text-xs text-emerald-700">Fulfilled</p>
                <p className="mt-1 text-xl font-semibold text-emerald-900">
                  {summary.ordersByStatus.fulfilled}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3">
                <p className="text-xs text-slate-500">Cancelled</p>
                <p className="mt-1 text-xl font-semibold text-slate-700">
                  {summary.ordersByStatus.cancelled}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-2 font-medium text-slate-700">
              <Users className="h-4 w-4 text-[#714B67]" />
              {summary.kpis.activeEmployeesCount} active team member(s)
            </span>
            <Link
              href="/employees"
              className="font-semibold text-[#714B67] hover:underline"
            >
              Directory
            </Link>
          </div>
        </section>
      </div>

      {/* Bottom Operational Panels */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Low Stock Watchlist
            </h3>
            <Link
              href="/inventory"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#714B67] hover:underline"
            >
              <span>Inventory</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {summary.lowStockProducts.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                All active SKUs are above reorder thresholds.
              </p>
            ) : (
              summary.lowStockProducts.map((item) => (
                <Link
                  key={item.id}
                  href={`/inventory?productId=${item.id}`}
                  className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/50 px-3 py-2.5 text-xs transition-colors hover:bg-slate-100/70"
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-medium text-slate-900">
                      {item.name}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {item.sku} &middot; Reorder at {item.reorderLevel}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 font-semibold ${
                      item.qtyAvailable === 0
                        ? "bg-rose-100 text-rose-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {item.qtyAvailable} left
                  </span>
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Open Receivables
            </h3>
            <Link
              href="/invoices"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#714B67] hover:underline"
            >
              <span>Invoices</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {summary.pendingInvoices.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                No unpaid or overdue invoices.
              </p>
            ) : (
              summary.pendingInvoices.map((inv) => (
                <Link
                  key={inv.id}
                  href="/invoices"
                  className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/50 px-3 py-2.5 text-xs transition-colors hover:bg-slate-100/70"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-slate-900">
                      <span className="font-mono text-[#714B67]">
                        {inv.invoiceNumber}
                      </span>{" "}
                      &middot; {inv.customerCompany}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                      <Clock className="h-3 w-3" />
                      Due {new Date(inv.dueDate).toLocaleDateString()} &middot;{" "}
                      {INVOICE_STATUS_LABELS[inv.status]}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-slate-900">
                    {formatCurrency(inv.balanceDueCents)}
                  </span>
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Recent Activity
            </h3>
            <span className="text-[11px] text-slate-400">Cross-module</span>
          </div>

          <div className="mt-4 space-y-2.5">
            {summary.recentActivity.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                No activity recorded yet.
              </p>
            ) : (
              summary.recentActivity.map((item) => {
                const Icon = ACTIVITY_ICONS[item.kind];
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-start gap-2.5 rounded-lg border border-slate-200/60 px-3 py-2 text-xs transition-colors hover:bg-slate-50"
                  >
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F5EFF3] text-[#714B67]">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-900">
                        {item.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {item.subtitle}
                      </p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
