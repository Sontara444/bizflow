"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  FileCode2,
  Globe,
  Package,
  Plus,
  Search,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/format";
import {
  ROLE_LABELS,
  type WorkspaceUser,
} from "@/modules/employees/employee.types";
import type { ProductDTO } from "@/modules/products/product.types";
import {
  SALES_STATUS_LABELS,
  type SalesOrderDTO,
} from "@/modules/sales/sales.types";
import type { WebsitePageDTO } from "@/modules/website/website.types";

interface WebsiteWorkspaceProps {
  currentUser: WorkspaceUser;
  initialPages: WebsitePageDTO[];
  initialOrders: SalesOrderDTO[];
  products: ProductDTO[];
}

interface PageFormState {
  slug: string;
  title: string;
  navLabel: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  bodyContent: string;
  ctaLabel: string;
  ctaHref: string;
  accentColor: string;
  sortOrder: string;
  showInNav: boolean;
  includeCatalog: boolean;
  isPublished: boolean;
}

const EMPTY_FORM: PageFormState = {
  slug: "",
  title: "",
  navLabel: "",
  heroBadge: "BizFlow Storefront",
  heroTitle: "",
  heroSubtitle: "",
  bodyContent: "",
  ctaLabel: "Shop Catalog",
  ctaHref: "#catalog",
  accentColor: "#714B67",
  sortOrder: "10",
  showInNav: true,
  includeCatalog: false,
  isPublished: true,
};

const ACCENT_PRESETS = [
  "#714B67",
  "#0284C7",
  "#0D9488",
  "#4F46E5",
  "#B45309",
];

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

export function WebsiteWorkspace({
  currentUser,
  initialPages,
  initialOrders,
  products,
}: WebsiteWorkspaceProps) {
  const router = useRouter();
  const canEdit =
    currentUser.role === "admin" || currentUser.role === "sales";

  const [pages, setPages] = useState<WebsitePageDTO[]>(initialPages);
  const [orders] = useState<SalesOrderDTO[]>(initialOrders);
  const [view, setView] = useState<"pages" | "preview" | "orders">("pages");

  const [search, setSearch] = useState("");
  const [publishFilter, setPublishFilter] = useState<
    "all" | "published" | "draft"
  >("all");
  const [previewPageId, setPreviewPageId] = useState<string>(
    initialPages[0]?.id ?? ""
  );

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPage, setEditingPage] = useState<WebsitePageDTO | null>(null);
  const [form, setForm] = useState<PageFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const stats = useMemo(() => {
    const publishedCount = pages.filter((p) => p.isPublished).length;
    const onlineRevenueCents = orders.reduce((s, o) => s + o.totalCents, 0);
    return {
      totalPages: pages.length,
      publishedCount,
      liveProducts: products.length,
      orderCount: orders.length,
      onlineRevenueCents,
    };
  }, [pages, orders, products]);

  const filteredPages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pages.filter((p) => {
      if (publishFilter === "published" && !p.isPublished) return false;
      if (publishFilter === "draft" && p.isPublished) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.heroTitle.toLowerCase().includes(q)
      );
    });
  }, [pages, search, publishFilter]);

  const selectedPreviewPage = useMemo(
    () => pages.find((p) => p.id === previewPageId) ?? pages[0] ?? null,
    [pages, previewPageId]
  );

  function openCreateModal() {
    setEditingPage(null);
    setForm({
      ...EMPTY_FORM,
      sortOrder: String((pages[pages.length - 1]?.sortOrder ?? 0) + 1),
    });
    setModalOpen(true);
  }

  function openEditModal(page: WebsitePageDTO) {
    setEditingPage(page);
    setForm({
      slug: page.slug,
      title: page.title,
      navLabel: page.navLabel,
      heroBadge: page.heroBadge,
      heroTitle: page.heroTitle,
      heroSubtitle: page.heroSubtitle,
      bodyContent: page.bodyContent,
      ctaLabel: page.ctaLabel,
      ctaHref: page.ctaHref,
      accentColor: page.accentColor || "#714B67",
      sortOrder: String(page.sortOrder),
      showInNav: page.showInNav,
      includeCatalog: page.includeCatalog,
      isPublished: page.isPublished,
    });
    setModalOpen(true);
  }

  async function handleSavePage(e: FormEvent) {
    e.preventDefault();
    if (!canEdit || submitting) return;

    setSubmitting(true);
    try {
      const payload = {
        ...(editingPage ? {} : { slug: form.slug.trim().toLowerCase() }),
        title: form.title.trim(),
        navLabel: form.navLabel.trim(),
        heroBadge: form.heroBadge.trim(),
        heroTitle: form.heroTitle.trim(),
        heroSubtitle: form.heroSubtitle.trim(),
        bodyContent: form.bodyContent.trim(),
        ctaLabel: form.ctaLabel.trim(),
        ctaHref: form.ctaHref.trim(),
        accentColor: form.accentColor.trim() || "#714B67",
        sortOrder: Number(form.sortOrder) || 0,
        showInNav: form.showInNav,
        includeCatalog: form.includeCatalog,
        isPublished: form.isPublished,
      };

      const url = editingPage
        ? `/api/website/pages/${editingPage.id}`
        : "/api/website/pages";
      const method = editingPage ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to save page.");
        return;
      }

      const saved: WebsitePageDTO = data.page;
      if (editingPage) {
        setPages((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
        toast.success(`Updated page "/${saved.slug}".`);
      } else {
        setPages((prev) =>
          [...prev, saved].sort((a, b) => a.sortOrder - b.sortOrder)
        );
        setPreviewPageId(saved.id);
        toast.success(`Created page "/${saved.slug}".`);
      }

      setModalOpen(false);
      router.refresh();
    } catch {
      toast.error("Network error while saving website page.");
    } finally {
      setSubmitting(false);
    }
  }

  async function togglePublish(page: WebsitePageDTO) {
    if (!canEdit || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/website/pages/${page.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !page.isPublished }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update status.");
        return;
      }
      const updated: WebsitePageDTO = data.page;
      setPages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      toast.success(
        updated.isPublished
          ? `Published "${updated.title}"`
          : `Moved "${updated.title}" to Draft`
      );
      router.refresh();
    } catch {
      toast.error("Network error updating page.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeletePage(page: WebsitePageDTO) {
    if (!canEdit || page.slug === "home" || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/website/pages/${page.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to delete page.");
        return;
      }
      setPages((prev) => prev.filter((p) => p.id !== page.id));
      toast.success(`Deleted page "/${page.slug}".`);
      router.refresh();
    } catch {
      toast.error("Network error deleting page.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header Control Panel */}
      <div className="bf-card px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="bf-icon-badge">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                  Website & Storefront
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#714B67]/15 bg-[#F7F1F5] px-2.5 py-0.5 text-xs font-medium text-[#714B67]">
                  <Shield className="h-3 w-3" />
                  {ROLE_LABELS[currentUser.role]}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Manage storefront CMS pages and receive live eCommerce orders directly into Sales & Inventory.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/websites"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <Globe className="h-3.5 w-3.5 text-[#714B67]" />
              Websites Builder
            </Link>
            <Link
              href="/shop"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#714B67]/25 bg-[#F7F1F5] px-3.5 text-xs font-semibold text-[#714B67] transition-colors hover:bg-[#efe4ec]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Storefront (/shop)
            </Link>
            <Link
              href="/sales"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <ShoppingCart className="h-3.5 w-3.5 text-[#714B67]" />
              Sales Orders
            </Link>
            <Link
              href="/products"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <Package className="h-3.5 w-3.5 text-[#714B67]" />
              Products
            </Link>
            {canEdit && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#714B67] px-4 text-xs font-semibold text-white shadow-[0_2px_6px_rgba(113,75,103,0.2)] transition-colors hover:bg-[#5E3C55]"
              >
                <Plus className="h-3.5 w-3.5" />
                New Page
              </button>
            )}
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <div className="inline-flex rounded-xl bg-slate-100/80 p-1">
            <button
              type="button"
              onClick={() => setView("pages")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                view === "pages"
                  ? "bg-white text-[#714B67] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              Pages & CMS ({pages.length})
            </button>
            <button
              type="button"
              onClick={() => setView("preview")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                view === "preview"
                  ? "bg-white text-[#714B67] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Page Preview
            </button>
            <button
              type="button"
              onClick={() => setView("orders")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                view === "orders"
                  ? "bg-white text-[#714B67] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Online Orders ({orders.length})
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">Published Pages</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            {stats.publishedCount}{" "}
            <span className="text-sm font-normal text-slate-400">
              / {stats.totalPages}
            </span>
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">Live Catalog SKUs</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            {stats.liveProducts}
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">Online Orders</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#714B67]">
            {stats.orderCount}
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">Storefront Revenue</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-emerald-700">
            {formatCurrency(stats.onlineRevenueCents)}
          </p>
        </div>
      </div>

      {/* View 1: CMS Pages */}
      {view === "pages" && (
        <div className="space-y-3.5">
          <div className="bf-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-xs flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pages or slugs..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm focus:border-[#714B67] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(["all", "published", "draft"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setPublishFilter(status)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                    publishFilter === status
                      ? "bg-[#714B67] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredPages.map((page) => (
              <div
                key={page.id}
                className="bf-card bf-card-interactive flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-slate-200"
                        style={{ backgroundColor: page.accentColor }}
                      />
                      <span className="font-mono text-xs font-semibold text-[#714B67]">
                        /{page.slug}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        page.isPublished
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {page.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                    {page.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                    {page.heroTitle}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
                      Nav: {page.showInNav ? page.navLabel : "Hidden"}
                    </span>
                    {page.includeCatalog && (
                      <span className="rounded bg-[#F5EFF3] px-2 py-0.5 font-medium text-[#714B67]">
                        Includes Catalog
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewPageId(page.id);
                        setView("preview");
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3 w-3" />
                      Preview
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditModal(page)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => togglePublish(page)}
                        className={`rounded-md px-2 py-1 text-xs font-medium ${
                          page.isPublished
                            ? "border border-slate-200 text-slate-600 hover:bg-slate-50"
                            : "bg-emerald-600 text-white hover:bg-emerald-700"
                        }`}
                      >
                        {page.isPublished ? "Unpublish" : "Publish"}
                      </button>
                    )}
                    {canEdit && page.slug !== "home" && (
                      <button
                        type="button"
                        onClick={() => handleDeletePage(page)}
                        className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete ${page.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* View 2: Embedded Live Preview */}
      {view === "preview" && selectedPreviewPage && (
        <div className="bf-card space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">
                Previewing Page:
              </span>
              <select
                value={selectedPreviewPage.id}
                onChange={(e) => setPreviewPageId(e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800"
              >
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    /{p.slug} — {p.title}
                  </option>
                ))}
              </select>
            </div>
            <Link
              href={`/shop?page=${selectedPreviewPage.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#714B67] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5E3C55]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View Live at /shop?page={selectedPreviewPage.slug}
            </Link>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200">
            <div
              className="p-8 text-white"
              style={{
                background: `linear-gradient(135deg, ${selectedPreviewPage.accentColor}, #1e293b)`,
              }}
            >
              <span className="inline-block rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold">
                {selectedPreviewPage.heroBadge}
              </span>
              <h2 className="mt-3 text-2xl font-bold">
                {selectedPreviewPage.heroTitle}
              </h2>
              {selectedPreviewPage.heroSubtitle && (
                <p className="mt-2 max-w-2xl text-sm text-white/90">
                  {selectedPreviewPage.heroSubtitle}
                </p>
              )}
              {selectedPreviewPage.ctaLabel && (
                <span className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-slate-900">
                  {selectedPreviewPage.ctaLabel}
                </span>
              )}
            </div>
            {selectedPreviewPage.bodyContent && (
              <div className="whitespace-pre-line bg-white p-6 text-sm text-slate-700">
                {selectedPreviewPage.bodyContent}
              </div>
            )}
            {selectedPreviewPage.includeCatalog && (
              <div className="border-t border-slate-100 bg-slate-50 px-6 py-4 text-xs text-slate-600">
                <span className="font-semibold text-[#714B67]">
                  [Live Catalog Block]
                </span>{" "}
                Renders {products.length} active products from Inventory with live Add-to-Cart checkout.
              </div>
            )}
          </div>
        </div>
      )}

      {/* View 3: Online Storefront Orders */}
      {view === "orders" && (
        <div className="bf-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200/80 text-left text-xs">
              <thead className="bg-slate-50/60 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">ERP Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No storefront orders yet. Place a test order at{" "}
                      <Link
                        href="/shop"
                        className="font-semibold text-[#714B67] underline"
                      >
                        /shop
                      </Link>
                      .
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-[#714B67]">
                        {order.orderNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {order.customerName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {order.customerCompany}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {order.items.reduce((s, i) => s + i.quantity, 0)} units
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          {SALES_STATUS_LABELS[order.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatCurrency(order.totalCents)}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href="/sales"
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Manage in Sales
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Page Modal */}
      {modalOpen && (
        <div className="bf-modal-backdrop">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200/75 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                {editingPage ? `Edit /${editingPage.slug}` : "New Website Page"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSavePage} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    URL Slug *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingPage)}
                    value={form.slug}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        slug: e.target.value.toLowerCase(),
                      }))
                    }
                    placeholder="pricing"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Page Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, title: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Navbar Label *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.navLabel}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, navLabel: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Hero Badge
                  </label>
                  <input
                    type="text"
                    value={form.heroBadge}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, heroBadge: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Accent Color
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    {ACCENT_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() =>
                          setForm((f) => ({ ...f, accentColor: c }))
                        }
                        className={`h-7 w-7 rounded-full border-2 ${
                          form.accentColor === c
                            ? "border-slate-900 scale-110"
                            : "border-transparent"
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={`Select color ${c}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Hero Headline *
                </label>
                <input
                  type="text"
                  required
                  value={form.heroTitle}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, heroTitle: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Hero Subtitle
                </label>
                <input
                  type="text"
                  value={form.heroSubtitle}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, heroSubtitle: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Body Content
                </label>
                <textarea
                  rows={4}
                  value={form.bodyContent}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, bodyContent: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    CTA Button Label
                  </label>
                  <input
                    type="text"
                    value={form.ctaLabel}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, ctaLabel: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    CTA Target URL
                  </label>
                  <input
                    type="text"
                    value={form.ctaHref}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, ctaHref: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.sortOrder}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, sortOrder: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-slate-700">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, isPublished: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-[#714B67]"
                  />
                  Published live
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.showInNav}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, showInNav: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-[#714B67]"
                  />
                  Show in Storefront Navbar
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.includeCatalog}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        includeCatalog: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-300 text-[#714B67]"
                  />
                  Embed Product Catalog
                </label>
              </div>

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
                  disabled={submitting}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5E3C55] disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Page"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
