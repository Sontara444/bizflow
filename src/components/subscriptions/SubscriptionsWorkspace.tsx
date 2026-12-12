"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  FileText,
  Handshake,
  Package,
  PauseCircle,
  PlayCircle,
  Plus,
  Receipt,
  Repeat,
  Search,
  Shield,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  centsToDollarsInput,
  dollarsToCents,
  formatCurrency,
} from "@/lib/format";
import type { CustomerDTO } from "@/modules/crm/crm.types";
import {
  ROLE_LABELS,
  type WorkspaceUser,
} from "@/modules/employees/employee.types";
import type { ProductDTO } from "@/modules/products/product.types";
import {
  BILLING_INTERVAL_LABELS,
  BILLING_INTERVALS,
  SUBSCRIPTION_STATUS_LABELS,
  type BillingInterval,
  type SubscriptionDTO,
  type SubscriptionStatus,
} from "@/modules/subscriptions/subscription.types";

interface SubscriptionsWorkspaceProps {
  currentUser: WorkspaceUser;
  initialSubscriptions: SubscriptionDTO[];
  customers: CustomerDTO[];
  products: ProductDTO[];
}

interface DraftPlanItem {
  productId: string;
  quantity: string;
  unitPriceDollars: string;
}

const STATUS_BADGE_STYLES: Record<SubscriptionStatus, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  active: "border-emerald-200 bg-emerald-50 text-emerald-700",
  paused: "border-amber-200 bg-amber-50 text-amber-800",
  cancelled: "border-rose-200 bg-rose-50 text-rose-700",
};

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : SHORT_DATE.format(d);
}

export function SubscriptionsWorkspace({
  currentUser,
  initialSubscriptions,
  customers,
  products,
}: SubscriptionsWorkspaceProps) {
  const router = useRouter();
  const canManage =
    currentUser.role === "admin" || currentUser.role === "sales";
  const canRenew = canManage || currentUser.role === "accountant";

  const [subscriptions, setSubscriptions] =
    useState<SubscriptionDTO[]>(initialSubscriptions);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    SubscriptionStatus | "all"
  >("all");
  const [intervalFilter, setIntervalFilter] = useState<
    BillingInterval | "all"
  >("all");
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSubscriptions[0]?.id ?? null
  );
  const [submitting, setSubmitting] = useState(false);

  // Create Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [planName, setPlanName] = useState("");
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [billingInterval, setBillingInterval] =
    useState<BillingInterval>("monthly");
  const [startDate, setStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [taxRateInput, setTaxRateInput] = useState("10");
  const [activateImmediately, setActivateImmediately] = useState(true);
  const [notes, setNotes] = useState("");
  const [draftItems, setDraftItems] = useState<DraftPlanItem[]>(() =>
    products[0]
      ? [
          {
            productId: products[0].id,
            quantity: "1",
            unitPriceDollars: centsToDollarsInput(products[0].unitPriceCents),
          },
        ]
      : []
  );

  const stats = useMemo(() => {
    const activeSubs = subscriptions.filter((s) => s.status === "active");
    const mrrCents = activeSubs.reduce((sum, s) => sum + s.mrrCents, 0);
    const totalBilledCents = subscriptions.reduce(
      (sum, s) =>
        sum + s.renewalHistory.reduce((rSum, r) => rSum + r.amountCents, 0),
      0
    );
    const totalInvoices = subscriptions.reduce(
      (sum, s) => sum + s.renewalHistory.length,
      0
    );
    return {
      activeCount: activeSubs.length,
      mrrCents,
      arrCents: mrrCents * 12,
      totalBilledCents,
      totalInvoices,
    };
  }, [subscriptions]);

  const filteredSubscriptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscriptions.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (intervalFilter !== "all" && s.billingInterval !== intervalFilter)
        return false;
      if (!q) return true;
      return (
        s.subscriptionCode.toLowerCase().includes(q) ||
        s.planName.toLowerCase().includes(q) ||
        s.customerCompany.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q)
      );
    });
  }, [subscriptions, search, statusFilter, intervalFilter]);

  const selectedSub = useMemo(
    () => subscriptions.find((s) => s.id === selectedId) ?? null,
    [subscriptions, selectedId]
  );

  function handleDraftProductChange(idx: number, nextProductId: string) {
    const prod = products.find((p) => p.id === nextProductId);
    setDraftItems((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              productId: nextProductId,
              unitPriceDollars: prod
                ? centsToDollarsInput(prod.unitPriceCents)
                : row.unitPriceDollars,
            }
          : row
      )
    );
  }

  function addDraftLine() {
    if (!products[0]) return;
    setDraftItems((prev) => [
      ...prev,
      {
        productId: products[0].id,
        quantity: "1",
        unitPriceDollars: centsToDollarsInput(products[0].unitPriceCents),
      },
    ]);
  }

  function removeDraftLine(idx: number) {
    setDraftItems((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleCreateSubscription(e: FormEvent) {
    e.preventDefault();
    if (!canManage || submitting) return;
    if (draftItems.length === 0) {
      toast.error("Add at least one plan item.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planName: planName.trim(),
          customerId,
          billingInterval,
          startDate,
          taxRatePercent: Number(taxRateInput) || 0,
          activateImmediately,
          notes: notes.trim(),
          items: draftItems.map((row) => ({
            productId: row.productId,
            quantity: Number(row.quantity) || 1,
            unitPriceCents: dollarsToCents(row.unitPriceDollars || "0"),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to create subscription.");
        return;
      }

      const created: SubscriptionDTO = data.subscription;
      setSubscriptions((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setModalOpen(false);
      setPlanName("");
      setNotes("");
      toast.success(`Subscription ${created.subscriptionCode} created.`);
      router.refresh();
    } catch {
      toast.error("Network error while creating subscription.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTransition(
    id: string,
    action: "activate" | "pause" | "resume" | "cancel"
  ) {
    if (!canManage || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/subscriptions/${id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update subscription status.");
        return;
      }
      const updated: SubscriptionDTO = data.subscription;
      setSubscriptions((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      toast.success(
        `${updated.subscriptionCode} is now ${SUBSCRIPTION_STATUS_LABELS[updated.status]}.`
      );
      router.refresh();
    } catch {
      toast.error("Network error updating subscription.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGenerateRenewal(id: string) {
    if (!canRenew || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/subscriptions/${id}/renew`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dueDays: 15 }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to generate renewal invoice.");
        return;
      }
      const updated: SubscriptionDTO = data.subscription;
      setSubscriptions((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      toast.success(
        `Generated renewal invoice ${data.invoice.invoiceNumber} (${formatCurrency(data.invoice.totalCents)}).`
      );
      router.refresh();
    } catch {
      toast.error("Network error generating renewal invoice.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    if (!canManage || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/subscriptions/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to delete subscription.");
        return;
      }
      setSubscriptions((prev) => prev.filter((s) => s.id !== id));
      if (selectedId === id) setSelectedId(null);
      toast.success("Subscription deleted.");
      router.refresh();
    } catch {
      toast.error("Network error deleting subscription.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bf-card px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="bf-icon-badge">
              <Repeat className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                  Subscriptions
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#714B67]/15 bg-[#F7F1F5] px-2.5 py-0.5 text-xs font-medium text-[#714B67]">
                  <Shield className="h-3 w-3" />
                  {ROLE_LABELS[currentUser.role]}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Recurring contracts synced with CRM Customers and 1-click renewal billing in Invoicing & Accounting.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/invoices"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <FileText className="h-3.5 w-3.5 text-[#714B67]" />
              Invoices
            </Link>
            <Link
              href="/crm"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <Handshake className="h-3.5 w-3.5 text-[#714B67]" />
              Customers
            </Link>
            <Link
              href="/products"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <Package className="h-3.5 w-3.5 text-[#714B67]" />
              Products
            </Link>
            {canManage && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#714B67] px-4 text-xs font-semibold text-white shadow-[0_2px_6px_rgba(113,75,103,0.2)] transition-colors hover:bg-[#5E3C55]"
              >
                <Plus className="h-3.5 w-3.5" />
                New Subscription
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">
            Active Subscriptions
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            {stats.activeCount}
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">
            Monthly Recurring (MRR)
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#714B67]">
            {formatCurrency(stats.mrrCents)}
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">
            Annualized Run Rate (ARR)
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-emerald-700">
            {formatCurrency(stats.arrCents)}
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">
            Renewals Invoiced ({stats.totalInvoices})
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            {formatCurrency(stats.totalBilledCents)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bf-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SUB #, plan, or customer..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm focus:border-[#714B67] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            {(["all", "active", "draft", "paused", "cancelled"] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition ${
                    statusFilter === st
                      ? "bg-[#714B67] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>
          <select
            value={intervalFilter}
            onChange={(e) =>
              setIntervalFilter(e.target.value as BillingInterval | "all")
            }
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
          >
            <option value="all">All Intervals</option>
            {BILLING_INTERVALS.map((inv) => (
              <option key={inv} value={inv}>
                {BILLING_INTERVAL_LABELS[inv]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Split Workspace: Table + Detail Drawer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="bf-card overflow-hidden lg:col-span-7">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200/80 text-left text-xs">
              <thead className="bg-slate-50/60 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Plan & Customer</th>
                  <th className="px-4 py-3">Interval</th>
                  <th className="px-4 py-3">Next Renewal</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubscriptions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No subscriptions found. Click &quot;New Subscription&quot; to create a recurring plan.
                    </td>
                  </tr>
                ) : (
                  filteredSubscriptions.map((sub) => (
                    <tr
                      key={sub.id}
                      onClick={() => setSelectedId(sub.id)}
                      className={`cursor-pointer transition ${
                        selectedId === sub.id
                          ? "bg-[#F5EFF3]/70"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-[#714B67]">
                        {sub.subscriptionCode}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {sub.planName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {sub.customerCompany} · {sub.customerName}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {BILLING_INTERVAL_LABELS[sub.billingInterval]}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDate(sub.nextBillingDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatCurrency(sub.totalCents)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_STYLES[sub.status]}`}
                        >
                          {SUBSCRIPTION_STATUS_LABELS[sub.status]}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Detail Panel */}
        <div className="lg:col-span-5">
          {!selectedSub ? (
            <div className="rounded-2xl border border-dashed border-slate-300/80 bg-white/80 p-8 text-center text-xs text-slate-500">
              Select a subscription row to inspect billing items, lifecycle actions, and renewal invoice history.
            </div>
          ) : (
            <div className="bf-card space-y-4 p-5">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#714B67]">
                      {selectedSub.subscriptionCode}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_STYLES[selectedSub.status]}`}
                    >
                      {SUBSCRIPTION_STATUS_LABELS[selectedSub.status]}
                    </span>
                  </div>
                  <h2 className="mt-1 text-base font-bold text-slate-900">
                    {selectedSub.planName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedSub.customerCompany} ({selectedSub.customerName})
                  </p>
                </div>

                {canManage &&
                  selectedSub.renewalHistory.length === 0 &&
                  (selectedSub.status === "draft" ||
                    selectedSub.status === "cancelled") && (
                    <button
                      type="button"
                      onClick={() => handleDelete(selectedSub.id)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete subscription"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
                <div>
                  <span className="text-slate-500">Cycle</span>
                  <p className="font-semibold text-slate-900">
                    {BILLING_INTERVAL_LABELS[selectedSub.billingInterval]}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">MRR Contribution</span>
                  <p className="font-semibold text-[#714B67]">
                    {formatCurrency(selectedSub.mrrCents)}/mo
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Start Date</span>
                  <p className="font-medium text-slate-800">
                    {formatDate(selectedSub.startDate)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Next Billing</span>
                  <p className="inline-flex items-center gap-1 font-semibold text-slate-900">
                    <CalendarClock className="h-3.5 w-3.5 text-[#714B67]" />
                    {formatDate(selectedSub.nextBillingDate)}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-2">
                {canRenew && selectedSub.status === "active" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleGenerateRenewal(selectedSub.id)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#714B67] px-3 py-2 text-xs font-semibold text-white hover:bg-[#5E3C55] disabled:opacity-50"
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    Generate Renewal Invoice
                  </button>
                )}

                {canManage && selectedSub.status === "draft" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleTransition(selectedSub.id, "activate")}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Activate
                  </button>
                )}

                {canManage && selectedSub.status === "active" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleTransition(selectedSub.id, "pause")}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    Pause
                  </button>
                )}

                {canManage && selectedSub.status === "paused" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleTransition(selectedSub.id, "resume")}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    Resume
                  </button>
                )}

                {canManage && selectedSub.status !== "cancelled" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleTransition(selectedSub.id, "cancel")}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                )}
              </div>

              {/* Recurring Items */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Recurring Plan Items
                </h3>
                <div className="mt-2 space-y-1.5">
                  {selectedSub.items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${idx}`}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{item.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.sku} · {item.quantity} x{" "}
                          {formatCurrency(item.unitPriceCents)}
                        </p>
                      </div>
                      <span className="font-semibold text-slate-900">
                        {formatCurrency(item.lineTotalCents)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex justify-between border-t border-slate-100 pt-2 text-xs font-bold text-slate-900">
                  <span>Cycle Total (incl. {selectedSub.taxRatePercent}% tax)</span>
                  <span className="text-[#714B67]">
                    {formatCurrency(selectedSub.totalCents)}
                  </span>
                </div>
              </div>

              {/* Renewal History */}
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Renewal Invoice History ({selectedSub.renewalHistory.length})
                  </h3>
                  <Link
                    href="/invoices"
                    className="text-[11px] font-medium text-[#714B67] hover:underline"
                  >
                    Open Invoices →
                  </Link>
                </div>
                {selectedSub.renewalHistory.length === 0 ? (
                  <p className="mt-2 rounded-lg border border-dashed border-slate-200 py-4 text-center text-xs text-slate-400">
                    No renewal invoices generated yet.
                  </p>
                ) : (
                  <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto">
                    {selectedSub.renewalHistory
                      .slice()
                      .reverse()
                      .map((rec, i) => (
                        <div
                          key={`${rec.invoiceId}-${i}`}
                          className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-mono font-semibold text-[#714B67]">
                              {rec.invoiceNumber}
                            </span>
                            <p className="text-[11px] text-slate-500">
                              Billed {formatDate(rec.billedAt)}
                            </p>
                          </div>
                          <span className="font-semibold text-slate-900">
                            {formatCurrency(rec.amountCents)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Subscription Modal */}
      {modalOpen && (
        <div className="bf-modal-backdrop">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200/75 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                Create Recurring Subscription
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleCreateSubscription}
              className="mt-4 space-y-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Plan / Contract Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    placeholder="Enterprise Annual Retainer"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Customer *
                  </label>
                  <select
                    required
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.name})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Billing Interval *
                  </label>
                  <select
                    value={billingInterval}
                    onChange={(e) =>
                      setBillingInterval(e.target.value as BillingInterval)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  >
                    {BILLING_INTERVALS.map((inv) => (
                      <option key={inv} value={inv}>
                        {BILLING_INTERVAL_LABELS[inv]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Tax Rate (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={taxRateInput}
                    onChange={(e) => setTaxRateInput(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              {/* Recurring Items */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700">
                    Recurring Plan Items *
                  </label>
                  <button
                    type="button"
                    onClick={addDraftLine}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#714B67] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Line
                  </button>
                </div>

                <div className="mt-2 space-y-2">
                  {draftItems.map((line, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2"
                    >
                      <div className="col-span-6">
                        <select
                          value={line.productId}
                          onChange={(e) =>
                            handleDraftProductChange(idx, e.target.value)
                          }
                          className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.sku} — {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          min={1}
                          value={line.quantity}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? { ...r, quantity: e.target.value }
                                  : r
                              )
                            )
                          }
                          placeholder="Qty"
                          className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={line.unitPriceDollars}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? { ...r, unitPriceDollars: e.target.value }
                                  : r
                              )
                            )
                          }
                          placeholder="Price $"
                          className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                      <div className="col-span-1 text-right">
                        {draftItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeDraftLine(idx)}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={activateImmediately}
                  onChange={(e) => setActivateImmediately(e.target.checked)}
                  className="rounded border-slate-300 text-[#714B67]"
                />
                Activate subscription immediately
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || customers.length === 0 || products.length === 0}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5E3C55] disabled:opacity-50"
                >
                  {submitting ? "Creating..." : "Create Subscription"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
