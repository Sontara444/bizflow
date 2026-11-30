"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  FilePlus2,
  PackageCheck,
  Plus,
  Search,
  Shield,
  ShoppingCart,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/format";
import type { CustomerDTO, LeadDTO } from "@/modules/crm/crm.types";
import {
  ROLE_LABELS,
  type EmployeeDTO,
} from "@/modules/employees/employee.types";
import type { ProductDTO } from "@/modules/products/product.types";
import {
  SALES_ORDER_STATUSES,
  SALES_STATUS_LABELS,
  type SalesOrderDTO,
  type SalesOrderStatus,
} from "@/modules/sales/sales.types";

interface SalesWorkspaceProps {
  currentUser: EmployeeDTO;
  initialOrders: SalesOrderDTO[];
  customers: CustomerDTO[];
  wonLeads: LeadDTO[];
  products: ProductDTO[];
  prefillCustomerId?: string;
  prefillLeadId?: string;
}

const STATUS_BADGE_STYLES: Record<SalesOrderStatus, string> = {
  quotation: "border-slate-200 bg-slate-100 text-slate-700",
  confirmed: "border-amber-200 bg-amber-50 text-amber-700",
  fulfilled: "border-emerald-200 bg-emerald-50 text-emerald-700",
  cancelled: "border-rose-200 bg-rose-50 text-rose-700",
};

interface DraftLineItem {
  productId: string;
  quantity: string;
}

export function SalesWorkspace({
  currentUser,
  initialOrders,
  customers,
  wonLeads,
  products,
  prefillCustomerId,
  prefillLeadId,
}: SalesWorkspaceProps) {
  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

  const [orders, setOrders] = useState<SalesOrderDTO[]>(initialOrders);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<SalesOrderStatus | "all">(
    "all"
  );

  const hasValidPrefillCustomer = Boolean(
    prefillCustomerId && customers.some((c) => c.id === prefillCustomerId)
  );

  const [createModalOpen, setCreateModalOpen] = useState(
    hasValidPrefillCustomer &&
      (currentUser.role === "admin" || currentUser.role === "sales")
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [customerId, setCustomerId] = useState(
    hasValidPrefillCustomer ? prefillCustomerId! : (customers[0]?.id ?? "")
  );
  const [leadId, setLeadId] = useState(prefillLeadId ?? "");
  const [taxRate, setTaxRate] = useState("0");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<DraftLineItem[]>([
    { productId: activeProducts[0]?.id ?? "", quantity: "1" },
  ]);

  const canManageSales =
    currentUser.role === "admin" || currentUser.role === "sales";
  const canFulfill =
    currentUser.role === "admin" || currentUser.role === "warehouse";

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const stats = useMemo(() => {
    const quotations = orders.filter((o) => o.status === "quotation");
    const confirmed = orders.filter((o) => o.status === "confirmed");
    const fulfilled = orders.filter((o) => o.status === "fulfilled");

    return {
      quotationCount: quotations.length,
      confirmedValueCents: confirmed.reduce((s, o) => s + o.totalCents, 0),
      fulfilledValueCents: fulfilled.reduce((s, o) => s + o.totalCents, 0),
      confirmedCount: confirmed.length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.customerCompany.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const draftTotals = useMemo(() => {
    const productMap = new Map(activeProducts.map((p) => [p.id, p]));
    let subtotalCents = 0;

    for (const line of lines) {
      const product = productMap.get(line.productId);
      const qty = Math.max(0, parseInt(line.quantity || "0", 10));
      if (product && qty > 0) {
        subtotalCents += product.unitPriceCents * qty;
      }
    }

    const rate = Math.min(50, Math.max(0, Number(taxRate) || 0));
    const taxCents = Math.round(subtotalCents * (rate / 100));
    return {
      subtotalCents,
      taxCents,
      totalCents: subtotalCents + taxCents,
    };
  }, [lines, activeProducts, taxRate]);

  const openCreateModal = () => {
    setCustomerId(customers[0]?.id ?? "");
    setLeadId("");
    setTaxRate("0");
    setNotes("");
    setLines([{ productId: activeProducts[0]?.id ?? "", quantity: "1" }]);
    setCreateModalOpen(true);
  };

  const addLineRow = () => {
    setLines((prev) => [
      ...prev,
      { productId: activeProducts[0]?.id ?? "", quantity: "1" },
    ]);
  };

  const removeLineRow = (index: number) => {
    setLines((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleCreateQuotation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!customerId) {
      toast.error("Please select a customer.");
      return;
    }

    const parsedItems = lines
      .map((line) => ({
        productId: line.productId,
        quantity: parseInt(line.quantity || "0", 10),
      }))
      .filter((item) => item.productId && item.quantity > 0);

    if (parsedItems.length === 0) {
      toast.error("Please add at least one valid product and quantity.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/sales/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          leadId: leadId || null,
          taxRatePercent: Math.min(50, Math.max(0, Number(taxRate) || 0)),
          notes,
          items: parsedItems,
        }),
      });

      const data = (await res.json()) as {
        order?: SalesOrderDTO;
        error?: string;
      };
      if (!res.ok || !data.order) {
        toast.error(data.error ?? "Failed to create quotation.");
        return;
      }

      setOrders((prev) => [data.order!, ...prev]);
      toast.success(`Created quotation ${data.order.orderNumber}.`);
      setCreateModalOpen(false);
      setSelectedOrderId(data.order.id);
    } catch {
      toast.error("Network error while creating quotation.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransition = async (
    orderId: string,
    action: "confirm" | "fulfill" | "cancel"
  ) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/sales/orders/${orderId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const data = (await res.json()) as {
        order?: SalesOrderDTO;
        error?: string;
      };
      if (!res.ok || !data.order) {
        toast.error(data.error ?? "Failed to update sales order.");
        return;
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === data.order!.id ? data.order! : o))
      );

      if (action === "confirm") {
        toast.success(
          `Confirmed ${data.order.orderNumber} and reserved inventory stock.`
        );
      } else if (action === "fulfill") {
        toast.success(
          `Fulfilled ${data.order.orderNumber} and deducted inventory stock.`
        );
      } else {
        toast.success(`Cancelled ${data.order.orderNumber}.`);
      }
    } catch {
      toast.error("Network error while updating sales order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Open Quotations
            </span>
            <ShoppingCart className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {stats.quotationCount}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Confirmed Backlog
            </span>
            <ClipboardCheck className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {formatCurrency(stats.confirmedValueCents)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {stats.confirmedCount} order(s) awaiting fulfillment
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Fulfilled Sales
            </span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {formatCurrency(stats.fulfilledValueCents)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Total Orders
            </span>
            <PackageCheck className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {orders.length}
          </p>
        </div>
      </div>

      {!canManageSales && !canFulfill && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only sales view ({ROLE_LABELS[currentUser.role]}). Sales staff
            create/confirm orders and Warehouse staff fulfill them.
          </span>
        </div>
      )}

      {/* Toolbar & Orders Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SO#, customer, company..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as SalesOrderStatus | "all")
              }
              aria-label="Filter order status"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              {SALES_ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {SALES_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>

          {canManageSales && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>New Quotation</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Items</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Salesperson</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    {orders.length === 0
                      ? "No quotations or sales orders yet. Create a quotation to get started."
                      : "No sales orders match the current filters."}
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5">
                      <span className="font-mono font-semibold text-indigo-700">
                        {order.orderNumber}
                      </span>
                      <p className="text-xs text-slate-400">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">
                        {order.customerCompany}
                      </p>
                      <p className="text-xs text-slate-500">
                        {order.customerName}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          STATUS_BADGE_STYLES[order.status]
                        }`}
                      >
                        {SALES_STATUS_LABELS[order.status]}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right text-slate-600">
                      {order.items.reduce((s, i) => s + i.quantity, 0)} unit(s)
                    </td>

                    <td className="px-4 py-3.5 text-right font-semibold text-slate-900">
                      {formatCurrency(order.totalCents)}
                    </td>

                    <td className="px-4 py-3.5 text-slate-700">
                      {order.salespersonName}
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(order.id)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        View Order
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: New Quotation */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Create New Quotation
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setCreateModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {customers.length === 0 || activeProducts.length === 0 ? (
              <div className="space-y-4 p-6 text-sm text-slate-600">
                <p>
                  To create a quotation, you need at least one{" "}
                  <Link
                    href="/crm"
                    className="font-medium text-indigo-600 hover:underline"
                  >
                    Customer
                  </Link>{" "}
                  and one active{" "}
                  <Link
                    href="/products"
                    className="font-medium text-indigo-600 hover:underline"
                  >
                    Product
                  </Link>
                  .
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleCreateQuotation}
                className="flex-1 space-y-4 overflow-y-auto p-6"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      Customer
                    </label>
                    <select
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      required
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    >
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.companyName} ({c.name})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      Linked CRM Lead (Optional)
                    </label>
                    <select
                      value={leadId}
                      onChange={(e) => setLeadId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    >
                      <option value="">None</option>
                      {wonLeads.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title} ({l.companyName})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Line Items */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Order Line Items
                    </span>
                    <button
                      type="button"
                      onClick={addLineRow}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Product</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {lines.map((line, index) => (
                      <div
                        key={index}
                        className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 sm:flex-row sm:items-center"
                      >
                        <select
                          value={line.productId}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((row, i) =>
                                i === index
                                  ? { ...row, productId: e.target.value }
                                  : row
                              )
                            )
                          }
                          className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                        >
                          {activeProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.sku} — {p.name} (
                              {formatCurrency(p.unitPriceCents)} |{" "}
                              {p.qtyAvailable} avail)
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={line.quantity}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((row, i) =>
                                  i === index
                                    ? { ...row, quantity: e.target.value }
                                    : row
                                )
                              )
                            }
                            aria-label="Quantity"
                            className="h-9 w-24 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                          />

                          {lines.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeLineRow(index)}
                              className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Remove line"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      Tax Rate (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      step="0.5"
                      value={taxRate}
                      onChange={(e) => setTaxRate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      Notes (Optional)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Delivery terms or reference..."
                      className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Summary Box */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatCurrency(draftTotals.subtotalCents)}</span>
                  </div>
                  <div className="mt-1 flex justify-between text-slate-600">
                    <span>Tax ({taxRate || 0}%)</span>
                    <span>{formatCurrency(draftTotals.taxCents)}</span>
                  </div>
                  <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
                    <span>Total</span>
                    <span>{formatCurrency(draftTotals.totalCents)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => !submitting && setCreateModalOpen(false)}
                    className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    <span>
                      {submitting ? "Creating..." : "Create Quotation"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Order Detail & Lifecycle */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-mono text-lg font-semibold text-slate-900">
                    {selectedOrder.orderNumber}
                  </h2>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      STATUS_BADGE_STYLES[selectedOrder.status]
                    }`}
                  >
                    {SALES_STATUS_LABELS[selectedOrder.status]}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedOrder.customerCompany} ({selectedOrder.customerName})
                  &middot; Salesperson: {selectedOrder.salespersonName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {selectedOrder.leadTitle && (
                <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 px-3.5 py-2 text-xs text-indigo-800">
                  Linked CRM Opportunity:{" "}
                  <strong>{selectedOrder.leadTitle}</strong>
                </div>
              )}

              {/* Line Items Snapshot */}
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-2.5">Product</th>
                      <th className="px-4 py-2.5 text-right">Unit Price</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                      <th className="px-4 py-2.5 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedOrder.items.map((item) => (
                      <tr key={item.productId}>
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-slate-900">
                            {item.name}
                          </p>
                          <span className="font-mono text-xs text-slate-500">
                            {item.sku}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-600">
                          {formatCurrency(item.unitPriceCents)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-800">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                          {formatCurrency(item.lineTotalCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(selectedOrder.subtotalCents)}</span>
                </div>
                <div className="mt-1 flex justify-between text-slate-600">
                  <span>Tax ({selectedOrder.taxRatePercent}%)</span>
                  <span>{formatCurrency(selectedOrder.taxCents)}</span>
                </div>
                <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-base font-semibold text-slate-900">
                  <span>Grand Total</span>
                  <span>{formatCurrency(selectedOrder.totalCents)}</span>
                </div>
              </div>

              {selectedOrder.notes && (
                <p className="text-xs text-slate-600">
                  <strong>Notes:</strong> {selectedOrder.notes}
                </p>
              )}

              {/* Lifecycle Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="text-xs text-slate-500">
                  {selectedOrder.status === "quotation" &&
                    "Confirming reserves inventory units atomically."}
                  {selectedOrder.status === "confirmed" &&
                    "Stock reserved. Ready for warehouse fulfillment."}
                  {selectedOrder.status === "fulfilled" &&
                    "Order fulfilled and stock deducted."}
                  {selectedOrder.status === "cancelled" &&
                    "Order cancelled."}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {selectedOrder.status === "quotation" && canManageSales && (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() =>
                          void handleTransition(selectedOrder.id, "cancel")
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>Cancel</span>
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() =>
                          void handleTransition(selectedOrder.id, "confirm")
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-medium text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Confirm &amp; Reserve Stock</span>
                      </button>
                    </>
                  )}

                  {selectedOrder.status === "confirmed" && canManageSales && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void handleTransition(selectedOrder.id, "cancel")
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>Cancel &amp; Release Stock</span>
                    </button>
                  )}

                  {selectedOrder.status === "confirmed" && canFulfill && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void handleTransition(selectedOrder.id, "fulfill")
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-medium text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <PackageCheck className="h-4 w-4" />
                      <span>Mark Fulfilled &amp; Deduct Stock</span>
                    </button>
                  )}

                  {(selectedOrder.status === "confirmed" ||
                    selectedOrder.status === "fulfilled") && (
                    <Link
                      href={`/invoices?salesOrderId=${selectedOrder.id}`}
                      className="inline-flex h-9 items-center rounded-lg bg-indigo-600 px-4 text-xs font-medium text-white hover:bg-indigo-700"
                    >
                      Generate Invoice
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
