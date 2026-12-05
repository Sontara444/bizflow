"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Factory,
  Play,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  ROLE_LABELS,
  type EmployeeDTO,
} from "@/modules/employees/employee.types";
import {
  MO_STATUS_LABELS,
  type BomDTO,
  type ManufacturingOrderDTO,
  type ManufacturingOrderStatus,
} from "@/modules/manufacturing/manufacturing.types";
import type { ProductDTO } from "@/modules/products/product.types";

interface ManufacturingWorkspaceProps {
  currentUser: EmployeeDTO;
  initialOrders: ManufacturingOrderDTO[];
  initialBoms: BomDTO[];
  products: ProductDTO[];
}

interface DraftComponentRow {
  productId: string;
  quantity: string;
}

const STATUS_BADGE_STYLES: Record<ManufacturingOrderStatus, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  confirmed: "border-[#714B67]/25 bg-[#F5EFF3] text-[#714B67]",
  in_progress: "border-amber-200 bg-amber-50 text-amber-800",
  done: "border-emerald-200 bg-emerald-50 text-emerald-700",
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

export function ManufacturingWorkspace({
  currentUser,
  initialOrders,
  initialBoms,
  products,
}: ManufacturingWorkspaceProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<ManufacturingOrderDTO[]>(initialOrders);
  const [boms, setBoms] = useState<BomDTO[]>(initialBoms);
  const [view, setView] = useState<"orders" | "boms">("orders");
  const [statusFilter, setStatusFilter] = useState<
    ManufacturingOrderStatus | "all"
  >("all");
  const [search, setSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [confirmDeleteMo, setConfirmDeleteMo] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Create MO Modal
  const [moModalOpen, setMoModalOpen] = useState(false);
  const [moProductId, setMoProductId] = useState(products[0]?.id ?? "");
  const [moBomId, setMoBomId] = useState("");
  const [moQty, setMoQty] = useState("1");
  const [moScheduledDate, setMoScheduledDate] = useState("");
  const [moNotes, setMoNotes] = useState("");
  const [moComponents, setMoComponents] = useState<DraftComponentRow[]>([]);

  // Create BOM Modal
  const [bomModalOpen, setBomModalOpen] = useState(false);
  const [bomProductId, setBomProductId] = useState(products[0]?.id ?? "");
  const [bomQtyProduced, setBomQtyProduced] = useState("1");
  const [bomNotes, setBomNotes] = useState("");
  const [bomComponents, setBomComponents] = useState<DraftComponentRow[]>([]);

  const canManage =
    currentUser.role === "admin" || currentUser.role === "warehouse";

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
        o.moNumber.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q) ||
        o.productSku.toLowerCase().includes(q) ||
        (o.bomCode?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [orders, statusFilter, search]);

  const filteredBoms = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return boms;
    return boms.filter(
      (b) =>
        b.bomCode.toLowerCase().includes(q) ||
        b.productName.toLowerCase().includes(q) ||
        b.productSku.toLowerCase().includes(q)
    );
  }, [boms, search]);

  const openCreateMoModal = (presetBom?: BomDTO) => {
    const firstProd = activeProducts[0];
    const secondProd = activeProducts[1] ?? activeProducts[0];
    setMoProductId(presetBom?.productId ?? firstProd?.id ?? "");
    setMoBomId(presetBom?.id ?? "");
    setMoQty(presetBom ? String(presetBom.quantityProduced) : "1");
    setMoScheduledDate(new Date().toISOString().slice(0, 10));
    setMoNotes("");
    setMoComponents(
      !presetBom && secondProd
        ? [{ productId: secondProd.id, quantity: "1" }]
        : []
    );
    setMoModalOpen(true);
  };

  const openCreateBomModal = () => {
    const firstProd = activeProducts[0];
    const secondProd = activeProducts[1] ?? activeProducts[0];
    setBomProductId(firstProd?.id ?? "");
    setBomQtyProduced("1");
    setBomNotes("");
    setBomComponents(
      secondProd ? [{ productId: secondProd.id, quantity: "1" }] : []
    );
    setBomModalOpen(true);
  };

  const handleCreateBom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!bomProductId || bomComponents.length === 0) {
      toast.error("Select a finished product and at least one raw component.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/manufacturing/boms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: bomProductId,
          quantityProduced: Math.max(1, Number.parseInt(bomQtyProduced, 10) || 1),
          components: bomComponents.map((c) => ({
            productId: c.productId,
            quantityPerUnit: Math.max(1, Number.parseInt(c.quantity, 10) || 1),
          })),
          notes: bomNotes.trim(),
        }),
      });
      const data = (await res.json()) as { bom?: BomDTO; error?: string };
      if (!res.ok || !data.bom) {
        toast.error(data.error ?? "Failed to create Bill of Materials.");
        return;
      }
      setBoms((prev) => [data.bom!, ...prev]);
      setBomModalOpen(false);
      toast.success(`Created ${data.bom.bomCode} for ${data.bom.productName}.`);
      router.refresh();
    } catch {
      toast.error("Network error while creating BOM.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBom = async (bom: BomDTO) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/manufacturing/boms/${bom.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete BOM.");
        return;
      }
      setBoms((prev) => prev.filter((b) => b.id !== bom.id));
      toast.success(`Deleted ${bom.bomCode}.`);
      router.refresh();
    } catch {
      toast.error("Network error while deleting BOM.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateMo = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!moProductId || (!moBomId && moComponents.length === 0)) {
      toast.error("Select a finished product and either a BOM or components.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        productId: moProductId,
        bomId: moBomId || undefined,
        quantityToProduce: Math.max(1, Number.parseInt(moQty, 10) || 1),
        scheduledDate: moScheduledDate || undefined,
        components: moBomId
          ? undefined
          : moComponents.map((c) => ({
              productId: c.productId,
              requiredQty: Math.max(1, Number.parseInt(c.quantity, 10) || 1),
            })),
        notes: moNotes.trim(),
      };

      const res = await fetch("/api/manufacturing/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        order?: ManufacturingOrderDTO;
        error?: string;
      };
      if (!res.ok || !data.order) {
        toast.error(data.error ?? "Failed to create manufacturing order.");
        return;
      }
      setOrders((prev) => [data.order!, ...prev]);
      setMoModalOpen(false);
      setView("orders");
      setSelectedOrderId(data.order.id);
      toast.success(`Created ${data.order.moNumber}.`);
      router.refresh();
    } catch {
      toast.error("Network error while creating manufacturing order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransitionMo = async (
    orderId: string,
    action: "confirm" | "start" | "complete" | "cancel"
  ) => {
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/manufacturing/orders/${orderId}/transition`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );
      const data = (await res.json()) as {
        order?: ManufacturingOrderDTO;
        error?: string;
      };
      if (!res.ok || !data.order) {
        toast.error(data.error ?? "Failed to update manufacturing order.");
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === data.order!.id ? data.order! : o))
      );
      toast.success(
        action === "complete"
          ? `Completed ${data.order.moNumber} and updated Inventory stock.`
          : `${data.order.moNumber} updated to ${MO_STATUS_LABELS[data.order.status]}.`
      );
      router.refresh();
    } catch {
      toast.error("Network error while updating manufacturing order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMo = async (orderId: string) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/manufacturing/orders/${orderId}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete manufacturing order.");
        return;
      }
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setSelectedOrderId(null);
      setConfirmDeleteMo(false);
      toast.success("Deleted manufacturing order.");
      router.refresh();
    } catch {
      toast.error("Network error while deleting manufacturing order.");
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
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-teal-600/15 text-teal-700">
              <Factory className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900">
              Manufacturing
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
            All MOs ({orders.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setView("orders");
              setStatusFilter("in_progress");
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === "orders" && statusFilter === "in_progress"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            In Progress (
            {orders.filter((o) => o.status === "in_progress").length})
          </button>

          <button
            type="button"
            onClick={() => {
              setView("orders");
              setStatusFilter("done");
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === "orders" && statusFilter === "done"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Done ({orders.filter((o) => o.status === "done").length})
          </button>

          <button
            type="button"
            onClick={() => setView("boms")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === "boms"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Bills of Materials ({boms.length})
          </button>
        </div>

        <Link
          href="/inventory"
          className="text-xs font-medium text-[#714B67] hover:underline"
        >
          Warehouse Stock &rarr;
        </Link>
      </div>

      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only manufacturing view ({ROLE_LABELS[currentUser.role]}).
            Admin and Warehouse roles can create BOMs and run production.
          </span>
        </div>
      )}

      {/* Odoo Control Panel */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          {canManage && activeProducts.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => openCreateMoModal()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
              >
                <Plus className="h-4 w-4" />
                <span>New MO</span>
              </button>
              <button
                type="button"
                onClick={openCreateBomModal}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <ClipboardList className="h-4 w-4" />
                <span>New BOM</span>
              </button>
            </>
          )}
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {view === "boms"
                ? "Bills of Materials"
                : statusFilter === "all"
                  ? "Manufacturing Orders"
                  : MO_STATUS_LABELS[statusFilter]}
            </p>
            <p className="text-[11px] text-slate-500">
              {view === "boms"
                ? `${filteredBoms.length} BOM(s)`
                : `${filteredOrders.length} order(s)`}
            </p>
          </div>
        </div>

        <div className="flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 focus-within:border-[#714B67] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#714B67]/20 sm:w-72">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          {view === "orders" && statusFilter !== "all" && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#714B67] px-2 py-0.5 text-[11px] font-medium text-white">
              {MO_STATUS_LABELS[statusFilter]}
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
              view === "boms"
                ? "Search BOM#, product, SKU..."
                : "Search MO#, product, BOM#..."
            }
            className="w-full min-w-[110px] bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Manufacturing Orders Table */}
      {view === "orders" ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Finished Product</th>
                  <th className="px-4 py-3">BOM</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3">Scheduled</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Components</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-sm text-slate-500"
                    >
                      No manufacturing orders found. Click{" "}
                      <strong>New MO</strong> or create a Bill of Materials to
                      begin production.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((mo) => {
                    const hasShortfall = mo.components.some(
                      (c) => c.availableStock < c.requiredQty
                    );
                    return (
                      <tr
                        key={mo.id}
                        onClick={() => {
                          setSelectedOrderId(mo.id);
                          setConfirmDeleteMo(false);
                        }}
                        className="cursor-pointer hover:bg-[#F5EFF3]/40"
                      >
                        <td className="px-4 py-3 font-mono font-semibold text-[#714B67]">
                          {mo.moNumber}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">
                            {mo.productName}
                          </p>
                          <span className="font-mono text-xs text-slate-400">
                            {mo.productSku}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">
                          {mo.bomCode ?? "Custom"}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {mo.quantityToProduce}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {formatDate(mo.scheduledDate)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                              STATUS_BADGE_STYLES[mo.status]
                            }`}
                          >
                            {MO_STATUS_LABELS[mo.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {mo.status === "done" || mo.status === "cancelled" ? (
                            <span className="text-slate-400">
                              {mo.components.length} line(s)
                            </span>
                          ) : hasShortfall ? (
                            <span className="inline-flex items-center gap-1 text-rose-600">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>Shortfall</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Ready ({mo.components.length})</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredBoms.length === 0 ? (
            <div className="col-span-full rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
              No Bills of Materials defined yet. Click <strong>New BOM</strong>{" "}
              above.
            </div>
          ) : (
            filteredBoms.map((bom) => (
              <div
                key={bom.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-[#714B67]">
                        {bom.bomCode}
                      </span>
                      <h3 className="mt-0.5 text-sm font-semibold text-slate-900">
                        {bom.productName}
                      </h3>
                      <span className="font-mono text-[11px] text-slate-400">
                        {bom.productSku} &middot; Produces {bom.quantityProduced}
                      </span>
                    </div>
                    {canManage && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleDeleteBom(bom)}
                        title="Delete BOM"
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                    {bom.components.map((c) => (
                      <li
                        key={c.productId}
                        className="flex items-center justify-between"
                      >
                        <span className="truncate">
                          {c.quantityPerUnit}x {c.name}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {c.availableStock} avail
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {canManage && (
                  <button
                    type="button"
                    onClick={() => openCreateMoModal(bom)}
                    className="mt-4 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#714B67]/30 bg-[#F5EFF3] text-xs font-medium text-[#714B67] hover:bg-[#ebd9e6]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Produce Using BOM</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Modal: MO Detail & Execution */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="font-mono text-lg font-semibold text-slate-900">
                  {selectedOrder.moNumber}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Produce {selectedOrder.quantityToProduce}x{" "}
                  <strong>{selectedOrder.productName}</strong> (
                  {selectedOrder.productSku}) &middot; Scheduled{" "}
                  {formatDate(selectedOrder.scheduledDate)}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {canManage &&
                  (selectedOrder.status === "draft" ||
                    selectedOrder.status === "cancelled") && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteMo((p) => !p)}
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

            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50/80 px-6 py-2.5 text-xs">
              {(["draft", "confirmed", "in_progress", "done"] as const).map(
                (step) => (
                  <span
                    key={step}
                    className={`rounded-md px-2.5 py-1 font-medium ${
                      selectedOrder.status === step
                        ? "bg-[#714B67] text-white"
                        : "border border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    {MO_STATUS_LABELS[step]}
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
              {confirmDeleteMo && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                  <span>
                    Delete <strong>{selectedOrder.moNumber}</strong>?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteMo(false)}
                      className="rounded-lg border border-rose-200 bg-white px-3 py-1 font-medium text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleDeleteMo(selectedOrder.id)}
                      className="rounded-lg bg-rose-600 px-3 py-1 font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      Confirm Delete
                    </button>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Components To Consume
                </h3>
                <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-2.5">Component</th>
                        <th className="px-4 py-2.5 text-right">To Consume</th>
                        <th className="px-4 py-2.5 text-right">Available</th>
                        <th className="px-4 py-2.5">Stock Check</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedOrder.components.map((comp) => {
                        const ok = comp.availableStock >= comp.requiredQty;
                        return (
                          <tr key={comp.productId}>
                            <td className="px-4 py-2.5">
                              <p className="font-medium text-slate-900">
                                {comp.name}
                              </p>
                              <span className="font-mono text-xs text-slate-400">
                                {comp.sku}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-semibold">
                              {comp.requiredQty}
                            </td>
                            <td className="px-4 py-2.5 text-right text-slate-600">
                              {comp.availableStock}
                            </td>
                            <td className="px-4 py-2.5 text-xs">
                              {selectedOrder.status === "done" ? (
                                <span className="text-emerald-700">
                                  Consumed
                                </span>
                              ) : ok ? (
                                <span className="text-emerald-700">
                                  Available
                                </span>
                              ) : (
                                <span className="font-medium text-rose-600">
                                  Short {comp.requiredQty - comp.availableStock}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {selectedOrder.status === "done" && (
                <Link
                  href="/inventory"
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                >
                  <Boxes className="h-3.5 w-3.5" />
                  <span>View Stock Consumption &amp; Receipt in Inventory</span>
                </Link>
              )}

              {canManage && (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
                  {selectedOrder.status === "draft" && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void handleTransitionMo(selectedOrder.id, "confirm")
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Confirm</span>
                    </button>
                  )}
                  {(selectedOrder.status === "draft" ||
                    selectedOrder.status === "confirmed") && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void handleTransitionMo(selectedOrder.id, "start")
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-xs font-medium text-white hover:bg-[#5E3D55]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Start Production</span>
                    </button>
                  )}
                  {(selectedOrder.status === "confirmed" ||
                    selectedOrder.status === "in_progress") && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void handleTransitionMo(selectedOrder.id, "complete")
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Produce All &amp; Update Stock</span>
                    </button>
                  )}
                  {(selectedOrder.status === "draft" ||
                    selectedOrder.status === "confirmed" ||
                    selectedOrder.status === "in_progress") && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void handleTransitionMo(selectedOrder.id, "cancel")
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

      {/* Modal: Create Manufacturing Order */}
      {moModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                New Manufacturing Order
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setMoModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateMo} className="space-y-4 p-6">
              {boms.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Bill of Materials (Optional)
                  </label>
                  <select
                    value={moBomId}
                    onChange={(e) => {
                      const bom = boms.find((b) => b.id === e.target.value);
                      setMoBomId(e.target.value);
                      if (bom) {
                        setMoProductId(bom.productId);
                        setMoQty(String(bom.quantityProduced));
                      }
                    }}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="">Custom Components (No BOM)</option>
                    {boms.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bomCode} — {b.productName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Product To Produce
                  </label>
                  <select
                    required
                    value={moProductId}
                    onChange={(e) => setMoProductId(e.target.value)}
                    disabled={Boolean(moBomId)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm disabled:bg-slate-50"
                  >
                    {activeProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={moQty}
                    onChange={(e) => setMoQty(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              {!moBomId && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Raw Material Components
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const fallback = activeProducts.find(
                          (p) => p.id !== moProductId
                        );
                        if (!fallback) return;
                        setMoComponents((prev) => [
                          ...prev,
                          { productId: fallback.id, quantity: "1" },
                        ]);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#714B67] hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Component</span>
                    </button>
                  </div>

                  {moComponents.map((comp, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 sm:grid-cols-12"
                    >
                      <select
                        value={comp.productId}
                        onChange={(e) =>
                          setMoComponents((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, productId: e.target.value }
                                : row
                            )
                          )
                        }
                        className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-8"
                      >
                        {activeProducts
                          .filter((p) => p.id !== moProductId)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.sku} — {p.name} ({p.qtyAvailable} avail)
                            </option>
                          ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        required
                        value={comp.quantity}
                        onChange={(e) =>
                          setMoComponents((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, quantity: e.target.value }
                                : row
                            )
                          )
                        }
                        className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-3"
                      />
                      {moComponents.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setMoComponents((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="flex h-8 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:col-span-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Scheduled Date
                  </label>
                  <input
                    type="date"
                    value={moScheduledDate}
                    onChange={(e) => setMoScheduledDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={moNotes}
                    onChange={(e) => setMoNotes(e.target.value)}
                    placeholder="Work center or batch info"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setMoModalOpen(false)}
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
                  <span>{submitting ? "Creating..." : "Create MO"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create BOM */}
      {bomModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Create Bill of Materials (BOM)
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setBomModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateBom} className="space-y-4 p-6">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Finished Product
                  </label>
                  <select
                    required
                    value={bomProductId}
                    onChange={(e) => setBomProductId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    {activeProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Yield Qty
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={bomQtyProduced}
                    onChange={(e) => setBomQtyProduced(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Components Per Batch
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const fallback = activeProducts.find(
                        (p) => p.id !== bomProductId
                      );
                      if (!fallback) return;
                      setBomComponents((prev) => [
                        ...prev,
                        { productId: fallback.id, quantity: "1" },
                      ]);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#714B67] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Component</span>
                  </button>
                </div>

                {bomComponents.map((comp, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 sm:grid-cols-12"
                  >
                    <select
                      value={comp.productId}
                      onChange={(e) =>
                        setBomComponents((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, productId: e.target.value } : row
                          )
                        )
                      }
                      className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-8"
                    >
                      {activeProducts
                        .filter((p) => p.id !== bomProductId)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.sku} — {p.name}
                          </option>
                        ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      required
                      value={comp.quantity}
                      onChange={(e) =>
                        setBomComponents((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, quantity: e.target.value } : row
                          )
                        )
                      }
                      className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-3"
                    />
                    {bomComponents.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setBomComponents((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="flex h-8 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:col-span-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setBomModalOpen(false)}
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
                  <span>{submitting ? "Saving..." : "Save BOM"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
