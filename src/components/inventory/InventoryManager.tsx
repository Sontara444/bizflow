"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownUp,
  ArrowRightLeft,
  Boxes,
  History,
  Lock,
  PackageCheck,
  Plus,
  Search,
  Shield,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ROLE_LABELS, type EmployeeDTO } from "@/modules/employees/employee.types";
import {
  MOVEMENT_TYPE_LABELS,
  STOCK_MOVEMENT_TYPES,
  type ManualMovementType,
  type StockMovementDTO,
  type StockMovementType,
} from "@/modules/inventory/inventory.types";
import type { ProductDTO } from "@/modules/products/product.types";

interface InventoryManagerProps {
  currentUser: EmployeeDTO;
  initialProducts: ProductDTO[];
  initialMovements: StockMovementDTO[];
}

const MOVEMENT_BADGE_STYLES: Record<StockMovementType, string> = {
  restock: "border-emerald-200 bg-emerald-50 text-emerald-700",
  outbound: "border-rose-200 bg-rose-50 text-rose-700",
  reserve: "border-amber-200 bg-amber-50 text-amber-700",
  release: "border-sky-200 bg-sky-50 text-sky-700",
  adjustment: "border-indigo-200 bg-indigo-50 text-indigo-700",
};

interface AdjustFormState {
  productId: string;
  type: ManualMovementType;
  direction: "add" | "remove";
  quantity: string;
  note: string;
}

export function InventoryManager({
  currentUser,
  initialProducts,
  initialMovements,
}: InventoryManagerProps) {
  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [movements, setMovements] =
    useState<StockMovementDTO[]>(initialMovements);

  const [activeTab, setActiveTab] = useState<"levels" | "ledger">("levels");
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [movementTypeFilter, setMovementTypeFilter] = useState<
    StockMovementType | "all"
  >("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<AdjustFormState>({
    productId: initialProducts[0]?.id ?? "",
    type: "restock",
    direction: "add",
    quantity: "1",
    note: "",
  });

  const canManage =
    currentUser.role === "admin" || currentUser.role === "warehouse";

  const stats = useMemo(() => {
    const onHand = products.reduce((sum, p) => sum + p.qtyOnHand, 0);
    const reserved = products.reduce((sum, p) => sum + p.qtyReserved, 0);
    const available = products.reduce((sum, p) => sum + p.qtyAvailable, 0);
    const lowStock = products.filter((p) => p.isActive && p.isLowStock).length;
    return { onHand, reserved, available, lowStock };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((p) => {
      if (lowStockOnly && !p.isLowStock) return false;
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        p.sku.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
      );
    });
  }, [products, search, lowStockOnly]);

  const filteredMovements = useMemo(() => {
    const query = search.trim().toLowerCase();
    return movements.filter((m) => {
      if (movementTypeFilter !== "all" && m.type !== movementTypeFilter) {
        return false;
      }
      if (!query) return true;
      return (
        m.productName.toLowerCase().includes(query) ||
        m.productSku.toLowerCase().includes(query) ||
        m.note.toLowerCase().includes(query) ||
        m.performedByName.toLowerCase().includes(query)
      );
    });
  }, [movements, movementTypeFilter, search]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === form.productId) ?? null,
    [products, form.productId]
  );

  const signedPreviewDelta = useMemo(() => {
    const qty = Math.max(0, parseInt(form.quantity || "0", 10));
    if (form.type === "restock") return qty;
    if (form.type === "outbound") return -qty;
    return form.direction === "add" ? qty : -qty;
  }, [form.type, form.direction, form.quantity]);

  const projectedOnHand = selectedProduct
    ? selectedProduct.qtyOnHand + signedPreviewDelta
    : 0;

  const openAdjustModal = (productId?: string) => {
    const targetId = productId ?? products[0]?.id ?? "";
    setForm({
      productId: targetId,
      type: "restock",
      direction: "add",
      quantity: "1",
      note: "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.productId) {
      toast.error("Please select a product.");
      return;
    }

    const qty = parseInt(form.quantity || "0", 10);
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.error("Quantity must be a positive whole number.");
      return;
    }

    const quantityChange =
      form.type === "restock"
        ? qty
        : form.type === "outbound"
          ? -qty
          : form.direction === "add"
            ? qty
            : -qty;

    setSubmitting(true);
    try {
      const res = await fetch("/api/inventory/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: form.productId,
          type: form.type,
          quantityChange,
          note: form.note,
        }),
      });

      const data = (await res.json()) as {
        product?: ProductDTO;
        movement?: StockMovementDTO;
        error?: string;
      };

      if (!res.ok || !data.product || !data.movement) {
        toast.error(data.error ?? "Failed to update stock.");
        return;
      }

      setProducts((prev) =>
        prev.map((p) => (p.id === data.product!.id ? data.product! : p))
      );
      setMovements((prev) => [data.movement!, ...prev]);
      toast.success(
        `Recorded ${MOVEMENT_TYPE_LABELS[data.movement.type]} for ${data.product.sku}.`
      );
      setModalOpen(false);
    } catch {
      toast.error("Network error while recording stock movement.");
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
              Total On Hand
            </span>
            <Boxes className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {stats.onHand}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Reserved Units
            </span>
            <Lock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {stats.reserved}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Available To Sell
            </span>
            <PackageCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {stats.available}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Low Stock Alerts
            </span>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {stats.lowStock}
          </p>
        </div>
      </div>

      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only inventory view ({ROLE_LABELS[currentUser.role]}). Only
            Administrators and Warehouse staff can record stock movements.
          </span>
        </div>
      )}

      {/* Main Card with Tabs */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Tabs */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("levels")}
              className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === "levels"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ArrowDownUp className="h-4 w-4" />
              <span>Stock Levels</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("ledger")}
              className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === "ledger"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <History className="h-4 w-4" />
              <span>Movement Ledger ({movements.length})</span>
            </button>
          </div>

          {canManage && products.length > 0 && (
            <button
              type="button"
              onClick={() => openAdjustModal()}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>Record Movement</span>
            </button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/40 px-4 py-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === "levels"
                  ? "Search SKU or product..."
                  : "Search SKU, product, note, staff..."
              }
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          {activeTab === "levels" ? (
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Low stock only</span>
            </label>
          ) : (
            <select
              value={movementTypeFilter}
              onChange={(e) =>
                setMovementTypeFilter(
                  e.target.value as StockMovementType | "all"
                )
              }
              aria-label="Filter movement type"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="all">All Movement Types</option>
              {STOCK_MOVEMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {MOVEMENT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Tab 1: Stock Levels */}
        {activeTab === "levels" && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Product &amp; SKU</th>
                  <th className="px-4 py-3 text-right">On Hand</th>
                  <th className="px-4 py-3 text-right">Reserved</th>
                  <th className="px-4 py-3 text-right">Available</th>
                  <th className="px-4 py-3 text-right">Reorder At</th>
                  <th className="px-4 py-3">Health</th>
                  {canManage && <th className="px-4 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canManage ? 7 : 6}
                      className="px-4 py-12 text-center text-sm text-slate-500"
                    >
                      {products.length === 0 ? (
                        <span>
                          No products found. Create products in the{" "}
                          <Link
                            href="/products"
                            className="font-medium text-indigo-600 hover:underline"
                          >
                            Products
                          </Link>{" "}
                          module first.
                        </span>
                      ) : (
                        "No products match the current filters."
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {product.name}
                        </p>
                        <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600">
                          {product.sku}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right font-medium text-slate-900">
                        {product.qtyOnHand}
                      </td>

                      <td className="px-4 py-3.5 text-right text-slate-500">
                        {product.qtyReserved}
                      </td>

                      <td className="px-4 py-3.5 text-right font-semibold text-slate-900">
                        {product.qtyAvailable}
                      </td>

                      <td className="px-4 py-3.5 text-right text-slate-500">
                        {product.reorderLevel}
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            product.qtyAvailable === 0
                              ? "bg-rose-50 text-rose-700"
                              : product.isLowStock
                                ? "bg-amber-50 text-amber-700"
                                : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {product.qtyAvailable === 0
                            ? "Out of Stock"
                            : product.isLowStock
                              ? "Low Stock"
                              : "Healthy"}
                        </span>
                      </td>

                      {canManage && (
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openAdjustModal(product.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                            <span>Adjust</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 2: Movement Ledger */}
        {activeTab === "ledger" && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Change</th>
                  <th className="px-4 py-3 text-right">On Hand</th>
                  <th className="px-4 py-3">Reference &amp; Note</th>
                  <th className="px-4 py-3">Performed By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMovements.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-sm text-slate-500"
                    >
                      No stock movements recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map((move) => (
                    <tr key={move.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                        {new Date(move.createdAt).toLocaleString()}
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {move.productName}
                        </p>
                        <span className="font-mono text-xs text-slate-500">
                          {move.productSku}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            MOVEMENT_BADGE_STYLES[move.type]
                          }`}
                        >
                          {MOVEMENT_TYPE_LABELS[move.type]}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono font-semibold">
                        {move.type === "reserve" ? (
                          <span className="text-amber-600">
                            {move.quantityChange} rsv
                          </span>
                        ) : move.type === "release" ? (
                          <span className="text-sky-600">
                            {move.quantityChange} rel
                          </span>
                        ) : (
                          <span
                            className={
                              move.quantityChange > 0
                                ? "text-emerald-600"
                                : "text-rose-600"
                            }
                          >
                            {move.quantityChange > 0
                              ? `+${move.quantityChange}`
                              : move.quantityChange}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-600">
                        {move.previousOnHand} &rarr; {move.newOnHand}
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="text-xs font-medium text-slate-700">
                          {move.referenceLabel}
                        </p>
                        {move.note && (
                          <p className="text-xs text-slate-500">{move.note}</p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-slate-700">
                        {move.performedByName}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Stock Movement Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Record Stock Movement
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Product
                </label>
                <select
                  value={form.productId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, productId: e.target.value }))
                  }
                  required
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                >
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.sku} — {product.name} ({product.qtyOnHand} on
                      hand)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Movement Type
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        type: e.target.value as ManualMovementType,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  >
                    <option value="restock">Restock (+)</option>
                    <option value="outbound">Outbound (-)</option>
                    <option value="adjustment">Manual Adjustment</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Quantity (Units)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.quantity}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, quantity: e.target.value }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>

              {form.type === "adjustment" && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, direction: "add" }))
                    }
                    className={`flex-1 rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                      form.direction === "add"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    + Add Stock
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, direction: "remove" }))
                    }
                    className={`flex-1 rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                      form.direction === "remove"
                        ? "border-rose-300 bg-rose-50 text-rose-700"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    - Remove Stock
                  </button>
                </div>
              )}

              {selectedProduct && (
                <div
                  className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                    projectedOnHand < selectedProduct.qtyReserved
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>Current On Hand: {selectedProduct.qtyOnHand}</span>
                    <span className="font-semibold">
                      Projected: {projectedOnHand}
                    </span>
                  </div>
                  {selectedProduct.qtyReserved > 0 && (
                    <p className="mt-1">
                      Reserved for orders: {selectedProduct.qtyReserved} unit(s)
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Reason / Note
                </label>
                <input
                  type="text"
                  value={form.note}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, note: e.target.value }))
                  }
                  placeholder="e.g., Supplier shipment #402 or damaged unit write-off"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => !submitting && setModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submitting ? "Recording..." : "Save Movement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
