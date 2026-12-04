"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowUpRight,
  History,
  LayoutGrid,
  List,
  Package,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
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
  const router = useRouter();
  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [viewMode, setViewMode] = useState<"cards" | "list">("cards");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "archived"
  >("active");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteProd, setConfirmDeleteProd] = useState<ProductDTO | null>(
    null
  );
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
      if (statusFilter === "active" && !product.isActive) return false;
      if (statusFilter === "archived" && product.isActive) return false;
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
  }, [products, search, categoryFilter, statusFilter, lowStockOnly]);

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

  const handleToggleArchive = async (product: ProductDTO) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !product.isActive }),
      });
      const data = (await res.json()) as {
        product?: ProductDTO;
        error?: string;
      };
      if (!res.ok || !data.product) {
        toast.error(data.error ?? "Failed to update product status.");
        return;
      }
      setProducts((prev) =>
        prev.map((item) =>
          item.id === data.product!.id ? data.product! : item
        )
      );
      toast.success(
        data.product.isActive
          ? `Restored ${data.product.sku}.`
          : `Archived ${data.product.sku}.`
      );
      router.refresh();
    } catch {
      toast.error("Network error while updating product.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!confirmDeleteProd) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/products/${confirmDeleteProd.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete product.");
        return;
      }
      setProducts((prev) =>
        prev.filter((item) => item.id !== confirmDeleteProd.id)
      );
      toast.success(`Deleted ${confirmDeleteProd.sku}.`);
      setConfirmDeleteProd(null);
      router.refresh();
    } catch {
      toast.error("Network error while deleting product.");
    } finally {
      setSubmitting(false);
    }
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
        router.refresh();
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
        router.refresh();
      }
    } catch {
      toast.error("Network error while saving product.");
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
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-purple-500/15 text-purple-700">
              <Package className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900">
              Products
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setStatusFilter("active");
              setLowStockOnly(false);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "active" && !lowStockOnly
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Active ({products.filter((p) => p.isActive).length})
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter("active");
              setLowStockOnly(true);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              lowStockOnly
                ? "bg-amber-50 text-amber-800"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Low Stock (
            {products.filter((p) => p.isActive && p.isLowStock).length})
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter("archived");
              setLowStockOnly(false);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "archived"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Archived ({products.filter((p) => !p.isActive).length})
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter("all");
              setLowStockOnly(false);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "all" && !lowStockOnly
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            All ({products.length})
          </button>
        </div>

        <Link
          href="/inventory"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#714B67] hover:underline"
        >
          <span>Inventory Movements</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only catalog view ({ROLE_LABELS[currentUser.role]}). Only
            Administrators and Warehouse staff can add or edit products.
          </span>
        </div>
      )}

      {/* Odoo Control Panel */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
            >
              <Plus className="h-4 w-4" />
              <span>New Product</span>
            </button>
          )}
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Product Catalog
            </p>
            <p className="text-[11px] text-slate-500">
              {filteredProducts.length} SKU(s) shown
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-2 lg:max-w-xl">
          <div className="flex min-h-9 flex-1 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 focus-within:border-[#714B67] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#714B67]/20">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            {categoryFilter !== "all" && (
              <span className="inline-flex items-center gap-1 rounded bg-[#714B67] px-2 py-0.5 text-[11px] font-medium text-white">
                <span>{categoryFilter}</span>
                <button
                  type="button"
                  onClick={() => setCategoryFilter("all")}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, name, category..."
              className="min-w-[130px] flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#714B67] focus:outline-none"
          >
            <option value="all">All Categories</option>
            {PRODUCT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        {/* View Switcher: Cards | List */}
        <div className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-50 p-1 lg:self-auto">
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              viewMode === "cards"
                ? "bg-white text-[#714B67] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
            <span className="hidden sm:inline">Cards</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              viewMode === "list"
                ? "bg-white text-[#714B67] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <List className="h-4 w-4" />
            <span className="hidden sm:inline">List</span>
          </button>
        </div>
      </div>

      {/* View 1: Odoo Product Cards Grid */}
      {viewMode === "cards" && (
        <>
          {filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm text-slate-500">
              {products.length === 0
                ? "No products in your catalog yet. Click New Product to add your first SKU."
                : "No products match the current filters."}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((product) => {
                const marginCents =
                  product.unitPriceCents - product.costPriceCents;
                const marginPercent =
                  product.unitPriceCents > 0
                    ? Math.round((marginCents / product.unitPriceCents) * 100)
                    : 0;

                return (
                  <div
                    key={product.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition-all hover:border-[#714B67]/35 hover:shadow-sm"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded bg-[#F5EFF3] px-2 py-0.5 font-mono text-xs font-semibold text-[#714B67]">
                          {product.sku}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            product.qtyAvailable === 0
                              ? "bg-rose-50 text-rose-700"
                              : product.isLowStock
                                ? "bg-amber-50 text-amber-700"
                                : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {product.qtyAvailable} avail
                        </span>
                      </div>

                      <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
                        {product.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {product.category}
                        {!product.isActive && " · Archived"}
                      </p>

                      <div className="mt-3 flex items-baseline justify-between border-t border-slate-100 pt-3">
                        <div>
                          <p className="text-base font-bold text-slate-900">
                            {formatCurrency(product.unitPriceCents)}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Cost {formatCurrency(product.costPriceCents)}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            marginCents >= 0
                              ? "text-emerald-600"
                              : "text-rose-600"
                          }`}
                        >
                          {marginPercent}% margin
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                      <Link
                        href={`/inventory?productId=${product.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#714B67]"
                      >
                        <History className="h-3.5 w-3.5" />
                        <span>Stock Log</span>
                      </Link>

                      {canManage && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleToggleArchive(product)}
                            title={
                              product.isActive ? "Archive" : "Restore"
                            }
                            className="rounded-md border border-slate-200 p-1 text-slate-500 hover:bg-slate-100"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProd(product)}
                            title="Delete"
                            className="rounded-md border border-slate-200 p-1 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* View 2: List Table */}
      {viewMode === "list" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Product &amp; SKU</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Price / Margin</th>
                  <th className="px-4 py-3 text-right">Cost</th>
                  <th className="px-4 py-3 text-right">Available</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-sm text-slate-500"
                    >
                      No products match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => {
                    const marginCents =
                      product.unitPriceCents - product.costPriceCents;
                    const marginPercent =
                      product.unitPriceCents > 0
                        ? Math.round(
                            (marginCents / product.unitPriceCents) * 100
                          )
                        : 0;

                    return (
                      <tr key={product.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">
                            {product.name}
                          </p>
                          <span className="mt-0.5 inline-block rounded bg-[#F5EFF3] px-1.5 py-0.5 font-mono text-xs font-medium text-[#714B67]">
                            {product.sku}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-slate-700">
                          {product.category}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <p className="font-medium text-slate-900">
                            {formatCurrency(product.unitPriceCents)}
                          </p>
                          <p
                            className={`text-[11px] ${
                              marginCents >= 0
                                ? "text-emerald-600"
                                : "text-rose-600"
                            }`}
                          >
                            {marginPercent}% margin
                          </p>
                        </td>

                        <td className="px-4 py-3 text-right text-slate-500">
                          {formatCurrency(product.costPriceCents)}
                        </td>

                        <td className="px-4 py-3 text-right">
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

                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              product.isActive
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                product.isActive
                                  ? "bg-emerald-500"
                                  : "bg-slate-400"
                              }`}
                            />
                            {product.isActive ? "Active" : "Archived"}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/inventory?productId=${product.id}`}
                              title="View stock history"
                              className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#714B67]"
                            >
                              <History className="h-3.5 w-3.5" />
                            </Link>

                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(product)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  <span>Edit</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() =>
                                    void handleToggleArchive(product)
                                  }
                                  title={
                                    product.isActive
                                      ? "Archive product"
                                      : "Restore product"
                                  }
                                  className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-100 disabled:opacity-50"
                                >
                                  <Archive className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProd(product)}
                                  title="Delete product"
                                  className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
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
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                      className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                      className="h-4 w-4 rounded border-slate-300 text-[#714B67] focus:ring-[#714B67]"
                    />
                    <span>Active in catalog (available for new orders)</span>
                  </label>
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                    To change stock quantities, record a movement in the{" "}
                    <Link
                      href="/inventory"
                      className="font-medium text-[#714B67] hover:underline"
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
                  className="h-9 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs hover:bg-[#5E3D55] disabled:opacity-60"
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

      {/* Delete Confirmation Modal */}
      {confirmDeleteProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete Product?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete{" "}
              <strong>{confirmDeleteProd.name}</strong> (
              <span className="font-mono">{confirmDeleteProd.sku}</span>)?
              Products with stock movements, orders, or invoices cannot be
              deleted and should be archived instead.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmDeleteProd(null)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeleteProduct()}
                className="h-9 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? "Deleting..." : "Delete Product"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
