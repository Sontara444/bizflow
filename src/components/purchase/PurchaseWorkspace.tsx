"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  FileText,
  Mail,
  PackageCheck,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Search,
  Send,
  Shield,
  ShoppingBag,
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
import {
  ROLE_LABELS,
  type EmployeeDTO,
} from "@/modules/employees/employee.types";
import type { ProductDTO } from "@/modules/products/product.types";
import {
  PURCHASE_STATUS_LABELS,
  type PurchaseOrderDTO,
  type PurchaseOrderStatus,
  type VendorDTO,
} from "@/modules/purchase/purchase.types";

interface PurchaseWorkspaceProps {
  currentUser: EmployeeDTO;
  initialOrders: PurchaseOrderDTO[];
  initialVendors: VendorDTO[];
  products: ProductDTO[];
}

interface DraftPurchaseLine {
  productId: string;
  quantity: string;
  unitCostDollars: string;
}

const STATUS_BADGE_STYLES: Record<PurchaseOrderStatus, string> = {
  rfq: "border-slate-200 bg-slate-100 text-slate-700",
  sent: "border-sky-200 bg-sky-50 text-sky-700",
  confirmed: "border-[#714B67]/25 bg-[#F5EFF3] text-[#714B67]",
  received: "border-emerald-200 bg-emerald-50 text-emerald-700",
  billed: "border-teal-200 bg-teal-50 text-teal-700",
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

export function PurchaseWorkspace({
  currentUser,
  initialOrders,
  initialVendors,
  products,
}: PurchaseWorkspaceProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<PurchaseOrderDTO[]>(initialOrders);
  const [vendors, setVendors] = useState<VendorDTO[]>(initialVendors);
  const [view, setView] = useState<"orders" | "vendors">("orders");
  const [statusFilter, setStatusFilter] = useState<
    PurchaseOrderStatus | "all"
  >("all");
  const [search, setSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Order Form Modal
  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [vendorId, setVendorId] = useState(initialVendors[0]?.id ?? "");
  const [expectedDate, setExpectedDate] = useState("");
  const [taxRate, setTaxRate] = useState("10");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<DraftPurchaseLine[]>([]);

  // Vendor Modal
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [vName, setVName] = useState("");
  const [vEmail, setVEmail] = useState("");
  const [vPhone, setVPhone] = useState("");
  const [vAddress, setVAddress] = useState("");
  const [vTerms, setVTerms] = useState("Net 30 Days");

  const canManage =
    currentUser.role === "admin" ||
    currentUser.role === "warehouse" ||
    currentUser.role === "accountant";

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.vendorName.toLowerCase().includes(q) ||
        o.buyerName.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, search]);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.email.toLowerCase().includes(q) ||
        v.address.toLowerCase().includes(q)
    );
  }, [vendors, search]);

  const filteredVolumeCents = useMemo(
    () => filteredOrders.reduce((s, o) => s + o.totalCents, 0),
    [filteredOrders]
  );

  const openCreateOrderModal = () => {
    const firstProd = activeProducts[0];
    setEditingOrderId(null);
    setVendorId(vendors[0]?.id ?? "");
    setExpectedDate(
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    );
    setTaxRate("10");
    setNotes("");
    setLines(
      firstProd
        ? [
            {
              productId: firstProd.id,
              quantity: "5",
              unitCostDollars: centsToDollarsInput(
                firstProd.costPriceCents || firstProd.unitPriceCents
              ),
            },
          ]
        : []
    );
    setFormMode("create");
  };

  const openEditOrderModal = (order: PurchaseOrderDTO) => {
    setEditingOrderId(order.id);
    setVendorId(order.vendorId);
    setExpectedDate(order.expectedDate.slice(0, 10));
    setTaxRate(String(order.taxRatePercent));
    setNotes(order.notes);
    setLines(
      order.items.map((i) => ({
        productId: i.productId,
        quantity: String(i.quantity),
        unitCostDollars: centsToDollarsInput(i.unitCostCents),
      }))
    );
    setFormMode("edit");
  };

  const handleCreateVendor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!vName.trim()) {
      toast.error("Vendor name is required.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/purchase/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: vName.trim(),
          email: vEmail.trim(),
          phone: vPhone.trim(),
          address: vAddress.trim(),
          paymentTerms: vTerms.trim(),
        }),
      });
      const data = (await res.json()) as {
        vendor?: VendorDTO;
        error?: string;
      };
      if (!res.ok || !data.vendor) {
        toast.error(data.error ?? "Failed to create vendor.");
        return;
      }
      setVendors((prev) =>
        [...prev, data.vendor!].sort((a, b) => a.name.localeCompare(b.name))
      );
      if (!vendorId) setVendorId(data.vendor.id);
      setVendorModalOpen(false);
      setVName("");
      setVEmail("");
      setVPhone("");
      setVAddress("");
      toast.success(`Added vendor ${data.vendor.name}.`);
      router.refresh();
    } catch {
      toast.error("Network error while creating vendor.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!vendorId || lines.length === 0) {
      toast.error("Select a vendor and add at least one product line.");
      return;
    }

    const parsedItems = lines.map((l) => ({
      productId: l.productId,
      quantity: Math.max(1, Number.parseInt(l.quantity, 10) || 1),
      unitCostCents: dollarsToCents(l.unitCostDollars),
    }));

    if (parsedItems.some((i) => i.unitCostCents <= 0)) {
      toast.error("Each line item requires a unit cost greater than $0.00.");
      return;
    }

    setSubmitting(true);
    try {
      const url =
        formMode === "edit" && editingOrderId
          ? `/api/purchase/orders/${editingOrderId}`
          : "/api/purchase/orders";
      const method = formMode === "edit" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorId,
          expectedDate: expectedDate || undefined,
          taxRatePercent: Number.parseFloat(taxRate) || 0,
          notes: notes.trim(),
          items: parsedItems,
        }),
      });
      const data = (await res.json()) as {
        order?: PurchaseOrderDTO;
        error?: string;
      };
      if (!res.ok || !data.order) {
        toast.error(data.error ?? "Failed to save purchase order.");
        return;
      }

      if (formMode === "edit") {
        setOrders((prev) =>
          prev.map((o) => (o.id === data.order!.id ? data.order! : o))
        );
        toast.success(`Updated ${data.order.orderNumber}.`);
      } else {
        setOrders((prev) => [data.order!, ...prev]);
        setSelectedOrderId(data.order.id);
        toast.success(`Created RFQ ${data.order.orderNumber}.`);
      }
      setFormMode(null);
      router.refresh();
    } catch {
      toast.error("Network error while saving purchase order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransition = async (
    orderId: string,
    action: "send" | "confirm" | "receive" | "bill" | "cancel"
  ) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/purchase/orders/${orderId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as {
        order?: PurchaseOrderDTO;
        error?: string;
      };
      if (!res.ok || !data.order) {
        toast.error(data.error ?? "Failed to update purchase order.");
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === data.order!.id ? data.order! : o))
      );

      if (action === "receive") {
        toast.success(
          `Received ${data.order.orderNumber} and restocked Inventory.`
        );
      } else if (action === "bill") {
        toast.success(
          `Created ${data.order.vendorBillNumber ?? "Vendor Bill"} in Accounting.`
        );
      } else {
        toast.success(
          `${data.order.orderNumber} updated to ${PURCHASE_STATUS_LABELS[data.order.status]}.`
        );
      }
      router.refresh();
    } catch {
      toast.error("Network error while updating purchase order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/purchase/orders/${orderId}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete purchase order.");
        return;
      }
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setSelectedOrderId(null);
      setConfirmDeleteOrder(false);
      toast.success("Deleted purchase order.");
      router.refresh();
    } catch {
      toast.error("Network error while deleting purchase order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Odoo Top Module Sub-Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="mr-3 flex items-center gap-2 border-r border-slate-200 pr-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#F5EFF3] text-[#714B67]">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900">
              Purchase
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setView("orders");
              setStatusFilter("all");
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === "orders" && statusFilter === "all"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            All Orders ({orders.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setView("orders");
              setStatusFilter("rfq");
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === "orders" && statusFilter === "rfq"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            RFQs ({orders.filter((o) => o.status === "rfq").length})
          </button>

          <button
            type="button"
            onClick={() => {
              setView("orders");
              setStatusFilter("confirmed");
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === "orders" && statusFilter === "confirmed"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            To Receive ({orders.filter((o) => o.status === "confirmed").length})
          </button>

          <button
            type="button"
            onClick={() => setView("vendors")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === "vendors"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Vendors ({vendors.length})
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>
            Shown Spend:{" "}
            <strong className="text-slate-900">
              {formatCurrency(filteredVolumeCents)}
            </strong>
          </span>
        </div>
      </div>

      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only purchase view ({ROLE_LABELS[currentUser.role]}). Admin,
            Warehouse, and Accountant roles can create RFQs and receive stock.
          </span>
        </div>
      )}

      {/* Odoo Control Panel */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          {canManage && view === "orders" && (
            <button
              type="button"
              onClick={openCreateOrderModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
            >
              <Plus className="h-4 w-4" />
              <span>New RFQ</span>
            </button>
          )}
          {canManage && (
            <button
              type="button"
              onClick={() => setVendorModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" />
              <span>Add Vendor</span>
            </button>
          )}
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {view === "vendors"
                ? "Approved Vendors"
                : statusFilter === "all"
                  ? "Requests for Quotation & Purchase Orders"
                  : PURCHASE_STATUS_LABELS[statusFilter]}
            </p>
            <p className="text-[11px] text-slate-500">
              {view === "vendors"
                ? `${filteredVendors.length} vendor(s)`
                : `${filteredOrders.length} order(s)`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-h-9 flex-1 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 focus-within:border-[#714B67] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#714B67]/20 sm:w-68">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            {view === "orders" && statusFilter !== "all" && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#714B67] px-2 py-0.5 text-[11px] font-medium text-white">
                {PURCHASE_STATUS_LABELS[statusFilter]}
                <button
                  type="button"
                  onClick={() => setStatusFilter("all")}
                  aria-label="Clear status filter"
                  className="hover:opacity-80"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                view === "vendors"
                  ? "Search vendor, email..."
                  : "Search PO#, vendor, buyer..."
              }
              className="w-full min-w-[110px] bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Orders Table */}
      {view === "orders" ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Vendor</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">Expected</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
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
                      {vendors.length === 0
                        ? "Add a vendor first, then click New RFQ to create a Purchase Order."
                        : "No purchase orders match the current filter."}
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => {
                        setSelectedOrderId(order.id);
                        setConfirmDeleteOrder(false);
                      }}
                      className="cursor-pointer hover:bg-[#F5EFF3]/40"
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-[#714B67]">
                        {order.orderNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {order.vendorName}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {order.buyerName}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDate(order.expectedDate)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            STATUS_BADGE_STYLES[order.status]
                          }`}
                        >
                          {PURCHASE_STATUS_LABELS[order.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatCurrency(order.totalCents)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500">
                        {order.vendorBillNumber ? (
                          <span className="font-mono text-teal-700">
                            {order.vendorBillNumber}
                          </span>
                        ) : (
                          <span>Open</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredVendors.length === 0 ? (
            <div className="col-span-full rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
              No vendors recorded yet. Click <strong>Add Vendor</strong> above.
            </div>
          ) : (
            filteredVendors.map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {v.name}
                  </h3>
                  <span className="rounded bg-[#F5EFF3] px-2 py-0.5 text-[11px] font-medium text-[#714B67]">
                    {v.paymentTerms}
                  </span>
                </div>
                {v.address && (
                  <p className="mt-1 text-xs text-slate-500">{v.address}</p>
                )}
                <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                  {v.email && (
                    <p className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      <span>{v.email}</span>
                    </p>
                  )}
                  {v.phone && (
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      <span>{v.phone}</span>
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Modal: Order Detail & Workflow Actions */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="font-mono text-lg font-semibold text-slate-900">
                  {selectedOrder.orderNumber}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedOrder.vendorName} &middot; Expected{" "}
                  {formatDate(selectedOrder.expectedDate)}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {canManage &&
                  (selectedOrder.status === "rfq" ||
                    selectedOrder.status === "sent") && (
                    <button
                      type="button"
                      onClick={() => openEditOrderModal(selectedOrder)}
                      title="Edit RFQ"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-[#F5EFF3] hover:text-[#714B67]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                {canManage &&
                  (selectedOrder.status === "rfq" ||
                    selectedOrder.status === "cancelled") && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOrder((p) => !p)}
                      title="Delete order"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setSelectedOrderId(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Odoo Statusbar Ribbon */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50/80 px-6 py-2.5 text-xs">
              {(["rfq", "sent", "confirmed", "received", "billed"] as const).map(
                (step) => (
                  <span
                    key={step}
                    className={`rounded-md px-2.5 py-1 font-medium ${
                      selectedOrder.status === step
                        ? "bg-[#714B67] text-white"
                        : "border border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    {PURCHASE_STATUS_LABELS[step]}
                  </span>
                )
              )}
              {selectedOrder.status === "cancelled" && (
                <span className="rounded-md bg-rose-100 px-2.5 py-1 font-medium text-rose-700">
                  Cancelled
                </span>
              )}
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {confirmDeleteOrder && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                  <span>
                    Delete <strong>{selectedOrder.orderNumber}</strong>?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOrder(false)}
                      className="rounded-lg border border-rose-200 bg-white px-3 py-1 font-medium text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleDeleteOrder(selectedOrder.id)}
                      className="rounded-lg bg-rose-600 px-3 py-1 font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      Confirm Delete
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-2.5">Product</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                      <th className="px-4 py-2.5 text-right">Unit Cost</th>
                      <th className="px-4 py-2.5 text-right">Subtotal</th>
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
                        <td className="px-4 py-2.5 text-right">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-600">
                          {formatCurrency(item.unitCostCents)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                          {formatCurrency(item.lineTotalCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Untaxed Subtotal</span>
                  <span>{formatCurrency(selectedOrder.subtotalCents)}</span>
                </div>
                <div className="mt-1 flex justify-between text-slate-600">
                  <span>Tax ({selectedOrder.taxRatePercent}%)</span>
                  <span>{formatCurrency(selectedOrder.taxCents)}</span>
                </div>
                <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
                  <span>Total</span>
                  <span>{formatCurrency(selectedOrder.totalCents)}</span>
                </div>
              </div>

              {/* Connected Links */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {(selectedOrder.status === "received" ||
                  selectedOrder.status === "billed") && (
                  <Link
                    href="/inventory"
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100"
                  >
                    <PackageCheck className="h-3.5 w-3.5" />
                    <span>View Stock Receipt in Inventory</span>
                  </Link>
                )}
                {selectedOrder.vendorBillNumber && (
                  <Link
                    href="/accounting"
                    className="inline-flex items-center gap-1 rounded-md border border-[#714B67]/25 bg-[#F5EFF3] px-2.5 py-1 font-medium text-[#714B67] hover:bg-[#ebd9e6]"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>
                      Linked Bill: {selectedOrder.vendorBillNumber} (Open Accounting)
                    </span>
                  </Link>
                )}
              </div>

              {/* Workflow Actions */}
              {canManage && (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
                  {selectedOrder.status === "rfq" && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void handleTransition(selectedOrder.id, "send")
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send RFQ</span>
                    </button>
                  )}
                  {(selectedOrder.status === "rfq" ||
                    selectedOrder.status === "sent") && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void handleTransition(selectedOrder.id, "confirm")
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-xs font-medium text-white hover:bg-[#5E3D55]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Confirm Order</span>
                    </button>
                  )}
                  {selectedOrder.status === "confirmed" && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void handleTransition(selectedOrder.id, "receive")
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      <PackageCheck className="h-3.5 w-3.5" />
                      <span>Receive Products into Inventory</span>
                    </button>
                  )}
                  {selectedOrder.status === "received" && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void handleTransition(selectedOrder.id, "bill")
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-xs font-medium text-white hover:bg-[#5E3D55]"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      <span>Create Vendor Bill in Accounting</span>
                    </button>
                  )}
                  {(selectedOrder.status === "rfq" ||
                    selectedOrder.status === "sent" ||
                    selectedOrder.status === "confirmed") && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void handleTransition(selectedOrder.id, "cancel")
                      }
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-200 px-3 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Cancel</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create / Edit RFQ */}
      {formMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {formMode === "edit"
                  ? "Edit Request for Quotation"
                  : "New Request for Quotation"}
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setFormMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Vendor
                  </label>
                  <select
                    required
                    value={vendorId}
                    onChange={(e) => setVendorId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    {vendors.length === 0 && (
                      <option value="">No vendors — add one first</option>
                    )}
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Expected Delivery
                  </label>
                  <input
                    type="date"
                    value={expectedDate}
                    onChange={(e) => setExpectedDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Product Lines
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const p = activeProducts[0];
                      if (!p) return;
                      setLines((prev) => [
                        ...prev,
                        {
                          productId: p.id,
                          quantity: "5",
                          unitCostDollars: centsToDollarsInput(
                            p.costPriceCents || p.unitPriceCents
                          ),
                        },
                      ]);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#714B67] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Line</span>
                  </button>
                </div>

                {lines.map((line, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12"
                  >
                    <select
                      aria-label="Product"
                      value={line.productId}
                      onChange={(e) => {
                        const prod = activeProducts.find(
                          (p) => p.id === e.target.value
                        );
                        setLines((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  productId: e.target.value,
                                  unitCostDollars: prod
                                    ? centsToDollarsInput(
                                        prod.costPriceCents ||
                                          prod.unitPriceCents
                                      )
                                    : row.unitCostDollars,
                                }
                              : row
                          )
                        );
                      }}
                      className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-6"
                    >
                      {activeProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} — {p.name}
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min="1"
                      required
                      value={line.quantity}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, quantity: e.target.value } : row
                          )
                        )
                      }
                      aria-label="Quantity"
                      className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-2"
                    />

                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={line.unitCostDollars}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, unitCostDollars: e.target.value }
                              : row
                          )
                        )
                      }
                      aria-label="Unit cost USD"
                      className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-3"
                    />

                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove line"
                        className="flex h-8 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:col-span-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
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
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Supplier reference or delivery notes"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setFormMode(null)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || vendors.length === 0}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    {submitting
                      ? "Saving..."
                      : formMode === "edit"
                        ? "Save RFQ"
                        : "Create RFQ"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Vendor */}
      {vendorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Add Supplier Vendor
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setVendorModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateVendor} className="space-y-4 p-6">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Vendor Name
                </label>
                <input
                  type="text"
                  required
                  value={vName}
                  onChange={(e) => setVName(e.target.value)}
                  placeholder="e.g. Azure Interior"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    type="email"
                    value={vEmail}
                    onChange={(e) => setVEmail(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={vPhone}
                    onChange={(e) => setVPhone(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Address
                  </label>
                  <input
                    type="text"
                    value={vAddress}
                    onChange={(e) => setVAddress(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Payment Terms
                  </label>
                  <input
                    type="text"
                    value={vTerms}
                    onChange={(e) => setVTerms(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setVendorModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>{submitting ? "Saving..." : "Add Vendor"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
