"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  DollarSign,
  Package,
  Pencil,
  Plus,
  Search,
  Shield,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  centsToDollarsInput,
  dollarsToCents,
  formatCurrency,
} from "@/lib/format";
import { ROLE_LABELS, type EmployeeDTO } from "@/modules/employees/employee.types";
import {
  PRODUCT_CATEGORIES,
  type ProductDTO,
} from "@/modules/products/product.types";

interface ProductsCatalogProps {
  currentUser: EmployeeDTO;
  initialProducts: ProductDTO[];
}

interface ProductFormState {
  sku: string;
  name: string;
  category: string;
  description: string;
  unitPrice: string;
  costPrice: string;
  initialStock: string;
  reorderLevel: string;
  isActive: boolean;
}

const EMPTY_FORM: ProductFormState = {
  sku: "",
  name: "",
  category: PRODUCT_CATEGORIES[0],
  description: "",
  unitPrice: "0.00",
  costPrice: "0.00",
  initialStock: "0",
  reorderLevel: "5",
  isActive: true,
};

export function ProductsCatalog({
  currentUser,
  initialProducts,
}: ProductsCatalogProps) {
  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const canManage =
    currentUser.role === "admin" || currentUser.role === "warehouse";

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      if (categoryFilter !== "all" && product.category !== categoryFilter) {
        return false;
      }
      if (lowStockOnly && !product.isLowStock) {
        return false;
      }
      if (!query) return true;
      return (
        product.name.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query)
      );
    });
  }, [products, search, categoryFilter, lowStockOnly]);

  const stats = useMemo(() => {
    const activeCount = products.filter((p) => p.isActive).length;
    const lowStockCount = products.filter(
      (p) => p.isActive && p.isLowStock
    ).length;
    const totalRetailValueCents = products.reduce(
      (sum, p) => sum + p.qtyOnHand * p.unitPriceCents,
      0
    );
    return {
      total: products.length,
      active: activeCount,
      lowStock: lowStockCount,
      retailValueCents: totalRetailValueCents,
    };
  }, [products]);

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setModalMode("create");
  };

  const openEditModal = (product: ProductDTO) => {
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      description: product.description,
      unitPrice: centsToDollarsInput(product.unitPriceCents),
      costPrice: centsToDollarsInput(product.costPriceCents),
      initialStock: String(product.qtyOnHand),
      reorderLevel: String(product.reorderLevel),
      isActive: product.isActive,
    });
    setEditingId(product.id);
    setModalMode("edit");
  };

  const closeModal = () => {
    if (submitting) return;
    setModalMode(null);
    setEditingId(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      const unitPriceCents = dollarsToCents(form.unitPrice);
      const costPriceCents = dollarsToCents(form.costPrice);
      const reorderLevel = Math.max(0, parseInt(form.reorderLevel || "0", 10));

      if (modalMode === "create") {
        const initialStock = Math.max(
          0,
          parseInt(form.initialStock || "0", 10)
        );

        const res = await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sku: form.sku,
            name: form.name,
            category: form.category,
            description: form.description,
            unitPriceCents,
            costPriceCents,
            initialStock,
            reorderLevel,
            isActive: form.isActive,
          }),
        });

        const data = (await res.json()) as {
          product?: ProductDTO;
          error?: string;
        };

        if (!res.ok || !data.product) {
          toast.error(data.error ?? "Failed to create product.");
          return;
        }

        setProducts((prev) => [data.product!, ...prev]);
        toast.success(`Added ${data.product.name} (${data.product.sku}).`);
        setModalMode(null);
      } else if (modalMode === "edit" && editingId) {
        const res = await fetch(`/api/products/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name,
            category: form.category,
            description: form.description,
            unitPriceCents,
            costPriceCents,
            reorderLevel,
            isActive: form.isActive,
          }),
        });

        const data = (await res.json()) as {
          product?: ProductDTO;
          error?: string;
        };

        if (!res.ok || !data.product) {
          toast.error(data.error ?? "Failed to update product.");
          return;
        }

        setProducts((prev) =>
          prev.map((item) =>
            item.id === data.product!.id ? data.product! : item
          )
        );
        toast.success(`Updated ${data.product.name}.`);
        setModalMode(null);
      }
    } catch {
      toast.error("Network error while saving product.");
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
              Total SKUs
            </span>
            <Package className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {stats.total}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Active Products
            </span>
            <Boxes className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {stats.active}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Low Stock Alerts
            </span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {stats.lowStock}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Stock Retail Value
            </span>
            <DollarSign className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {formatCurrency(stats.retailValueCents)}
          </p>
        </div>
      </div>

      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only catalog view ({ROLE_LABELS[currentUser.role]}). Only
            Administrators and Warehouse staff can add or edit products.
          </span>
        </div>
      )}

      {/* Toolbar + Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU, name, category..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="all">All Categories</option>
              {PRODUCT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-700 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Low stock only</span>
            </label>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/inventory"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <span>Manage Stock</span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" />
            </Link>

            {canManage && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                <span>Add Product</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Product &amp; SKU</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Selling Price</th>
                <th className="px-4 py-3 text-right">Cost</th>
                <th className="px-4 py-3 text-right">Available</th>
                <th className="px-4 py-3">Status</th>
                {canManage && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    {products.length === 0
                      ? "No products in your catalog yet. Add your first SKU to get started."
                      : "No products match the current filters."}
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

                    <td className="px-4 py-3.5 text-slate-700">
                      {product.category}
                    </td>

                    <td className="px-4 py-3.5 text-right font-medium text-slate-900">
                      {formatCurrency(product.unitPriceCents)}
                    </td>

                    <td className="px-4 py-3.5 text-right text-slate-500">
                      {formatCurrency(product.costPriceCents)}
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          product.qtyAvailable === 0
                            ? "bg-rose-50 text-rose-700"
                            : product.isLowStock
                              ? "bg-amber-50 text-amber-700"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {product.qtyAvailable} units
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          product.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            product.isActive ? "bg-emerald-500" : "bg-slate-400"
                          }`}
                        />
                        {product.isActive ? "Active" : "Archived"}
                      </span>
                    </td>

                    {canManage && (
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {modalMode === "create" ? "Add New Product" : "Edit Product"}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    SKU Code
                  </label>
                  <input
                    type="text"
                    required
                    disabled={modalMode === "edit"}
                    value={form.sku}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        sku: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="CHR-01"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  >
                    {PRODUCT_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Ergonomic Office Chair"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Selling Price (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.unitPrice}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        unitPrice: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Cost Price (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.costPrice}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        costPrice: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {modalMode === "create" && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      Opening Stock (Units)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={form.initialStock}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          initialStock: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Low-Stock Reorder Level
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.reorderLevel}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        reorderLevel: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Short product details..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              {modalMode === "edit" && (
                <>
                  <label className="flex items-center gap-2.5 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          isActive: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Active in catalog (available for new orders)</span>
                  </label>
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                    To change stock quantities, record a movement in the{" "}
                    <Link
                      href="/inventory"
                      className="font-medium text-indigo-600 hover:underline"
                    >
                      Inventory
                    </Link>{" "}
                    module so the audit ledger stays accurate.
                  </p>
                </>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submitting
                    ? "Saving..."
                    : modalMode === "create"
                      ? "Create Product"
                      : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
