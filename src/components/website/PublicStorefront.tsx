"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Globe,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/format";
import type { ProductDTO } from "@/modules/products/product.types";
import type {
  StorefrontCheckoutResultDTO,
  WebsitePageDTO,
} from "@/modules/website/website.types";

interface PublicStorefrontProps {
  pages: WebsitePageDTO[];
  initialProducts: ProductDTO[];
  initialSlug?: string;
}

interface CartItem {
  productId: string;
  sku: string;
  name: string;
  unitPriceCents: number;
  maxAvailable: number;
  quantity: number;
}

export function PublicStorefront({
  pages,
  initialProducts,
  initialSlug,
}: PublicStorefrontProps) {
  const router = useRouter();
  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [activeSlug, setActiveSlug] = useState<string>(() => {
    if (initialSlug && pages.some((p) => p.slug === initialSlug)) {
      return initialSlug;
    }
    return pages.find((p) => p.slug === "home")?.slug ?? pages[0]?.slug ?? "";
  });

  const activePage = useMemo(
    () => pages.find((p) => p.slug === activeSlug) ?? pages[0] ?? null,
    [pages, activeSlug]
  );

  const navPages = useMemo(
    () => pages.filter((p) => p.showInNav),
    [pages]
  );

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Checkout form fields
  const [customerName, setCustomerName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] =
    useState<StorefrontCheckoutResultDTO | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const cartTotals = useMemo(() => {
    const subtotalCents = cart.reduce(
      (sum, item) => sum + item.unitPriceCents * item.quantity,
      0
    );
    const taxCents = Math.round(subtotalCents * 0.1);
    const totalCents = subtotalCents + taxCents;
    const itemCount = cart.reduce((s, i) => s + i.quantity, 0);
    return { subtotalCents, taxCents, totalCents, itemCount };
  }, [cart]);

  function addToCart(product: ProductDTO) {
    if (product.qtyAvailable <= 0) {
      toast.error(`${product.name} is currently out of stock.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.qtyAvailable) {
          toast.error(
            `Only ${product.qtyAvailable} units of ${product.sku} available.`
          );
          return prev;
        }
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          unitPriceCents: product.unitPriceCents,
          maxAvailable: product.qtyAvailable,
          quantity: 1,
        },
      ];
    });
    toast.success(`Added ${product.name} to cart.`);
  }

  function updateQty(productId: string, nextQty: number) {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId
          ? { ...i, quantity: Math.min(nextQty, i.maxAvailable) }
          : i
      )
    );
  }

  async function handleCheckoutSubmit(e: FormEvent) {
    e.preventDefault();
    if (cart.length === 0 || submitting) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/storefront/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          companyName,
          email,
          phone,
          shippingAddress,
          notes,
          taxRatePercent: 10,
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to complete checkout.");
        return;
      }

      const checkoutResult: StorefrontCheckoutResultDTO = data.checkout;
      // Reflect reserved stock locally
      const qtySold = new Map<string, number>();
      for (const item of cart) {
        qtySold.set(
          item.productId,
          (qtySold.get(item.productId) ?? 0) + item.quantity
        );
      }

      setProducts((prev) =>
        prev.map((p) => {
          const ordered = qtySold.get(p.id);
          if (!ordered) return p;
          const nextReserved = p.qtyReserved + ordered;
          const nextAvail = Math.max(0, p.qtyOnHand - nextReserved);
          return {
            ...p,
            qtyReserved: nextReserved,
            qtyAvailable: nextAvail,
            isLowStock: nextAvail <= p.reorderLevel,
          };
        })
      );

      setConfirmation(checkoutResult);
      setCart([]);
      setCartOpen(false);
      toast.success(
        `Order ${checkoutResult.orderNumber} confirmed and stock reserved.`
      );
      router.refresh();
    } catch {
      toast.error("Network error while placing order.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Storefront Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveSlug(pages[0]?.slug ?? "home")}
              className="flex items-center gap-2 text-left"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#714B67] text-white">
                <Globe className="h-4 w-4" />
              </span>
              <span className="text-base font-bold tracking-tight text-slate-900">
                BizFlow Storefront
              </span>
            </button>

            <nav className="hidden items-center gap-1 sm:flex">
              {navPages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveSlug(p.slug)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    activePage?.slug === p.slug
                      ? "bg-[#F5EFF3] text-[#714B67]"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {p.navLabel}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/website"
              className="hidden rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:inline-flex"
            >
              Manage in ERP
            </Link>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-2 rounded-lg bg-[#714B67] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#5E3C55]"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>Cart ({cartTotals.itemCount})</span>
              {cartTotals.itemCount > 0 && (
                <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">
                  {formatCurrency(cartTotals.totalCents)}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        {navPages.length > 1 && (
          <div className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 sm:hidden">
            {navPages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActiveSlug(p.slug)}
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium ${
                  activePage?.slug === p.slug
                    ? "bg-[#714B67] text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {p.navLabel}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {confirmation && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                <div>
                  <h2 className="text-base font-bold text-emerald-950">
                    Order Confirmed: {confirmation.orderNumber}
                  </h2>
                  <p className="mt-0.5 text-sm text-emerald-800">
                    Thank you, {confirmation.customerName}. Total{" "}
                    <span className="font-semibold">
                      {formatCurrency(confirmation.totalCents)}
                    </span>{" "}
                    has been reserved in BizFlow Inventory & routed to Sales.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                className="self-start rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Active CMS Hero + Content */}
        {activePage && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div
              className="px-6 py-10 text-white sm:px-10 sm:py-12"
              style={{
                background: `linear-gradient(135deg, ${activePage.accentColor || "#714B67"}, #1e293b)`,
              }}
            >
              <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide backdrop-blur">
                {activePage.heroBadge}
              </span>
              <h1 className="mt-4 max-w-3xl text-2xl font-bold tracking-tight sm:text-4xl">
                {activePage.heroTitle}
              </h1>
              {activePage.heroSubtitle && (
                <p className="mt-3 max-w-2xl text-sm text-white/90 sm:text-base">
                  {activePage.heroSubtitle}
                </p>
              )}
              {activePage.ctaLabel && (
                <div className="mt-6">
                  {activePage.ctaHref.startsWith("#") ? (
                    <a
                      href={activePage.ctaHref}
                      className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm hover:bg-slate-100"
                    >
                      {activePage.ctaLabel}
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const homePage = pages.find((p) => p.slug === "home");
                        if (homePage) setActiveSlug(homePage.slug);
                      }}
                      className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm hover:bg-slate-100"
                    >
                      {activePage.ctaLabel}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {activePage.bodyContent && (
              <div className="whitespace-pre-line px-6 py-6 text-sm leading-relaxed text-slate-700 sm:px-10">
                {activePage.bodyContent}
              </div>
            )}
          </section>
        )}

        {/* Storefront Product Catalog */}
        {(activePage?.includeCatalog ?? true) && (
          <section id="catalog" className="space-y-4">
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-[#714B67]" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Live Product Catalog
                  </h2>
                  <p className="text-xs text-slate-500">
                    Real-time stock availability synced with BizFlow Inventory
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search catalog..."
                    className="w-56 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm focus:border-[#714B67] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter("all")}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                  categoryFilter === "all"
                    ? "bg-[#714B67] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                All Categories ({products.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                    categoryFilter === cat
                      ? "bg-[#714B67] text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                No products match your search criteria.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredProducts.map((product) => {
                  const outOfStock = product.qtyAvailable <= 0;
                  return (
                    <div
                      key={product.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#714B67]/50 hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                            {product.sku}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              outOfStock
                                ? "bg-rose-100 text-rose-700"
                                : product.isLowStock
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {outOfStock
                              ? "Out of Stock"
                              : `${product.qtyAvailable} in stock`}
                          </span>
                        </div>
                        <div className="mt-3 flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5EFF3] text-[#714B67]">
                            <Package className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="text-base font-semibold text-slate-900">
                              {product.name}
                            </h3>
                            <p className="text-xs text-slate-500">
                              {product.category}
                            </p>
                          </div>
                        </div>
                        {product.description && (
                          <p className="mt-3 line-clamp-2 text-xs text-slate-600">
                            {product.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                        <span className="text-lg font-bold text-slate-900">
                          {formatCurrency(product.unitPriceCents)}
                        </span>
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => addToCart(product)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#714B67] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#5E3C55] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add to Cart
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                Shopping Cart ({cartTotals.itemCount})
              </h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {cart.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
                  Your storefront cart is empty.
                </div>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {cart.map((item) => (
                      <div
                        key={item.productId}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.sku} · {formatCurrency(item.unitPriceCents)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center rounded-md border border-slate-200">
                            <button
                              type="button"
                              onClick={() =>
                                updateQty(item.productId, item.quantity - 1)
                              }
                              className="px-2 py-1 text-slate-600 hover:bg-slate-100"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[24px] text-center text-xs font-semibold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateQty(item.productId, item.quantity + 1)
                              }
                              className="px-2 py-1 text-slate-600 hover:bg-slate-100"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => updateQty(item.productId, 0)}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>{formatCurrency(cartTotals.subtotalCents)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Estimated Tax (10%)</span>
                      <span>{formatCurrency(cartTotals.taxCents)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
                      <span>Total</span>
                      <span className="text-[#714B67]">
                        {formatCurrency(cartTotals.totalCents)}
                      </span>
                    </div>
                  </div>

                  <form
                    id="storefront-checkout-form"
                    onSubmit={handleCheckoutSubmit}
                    className="space-y-3 border-t border-slate-200 pt-4"
                  >
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Customer & Delivery Details
                    </h4>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full Name *"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#714B67] focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Company / Organization *"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#714B67] focus:outline-none"
                    />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Work Email *"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#714B67] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Phone"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#714B67] focus:outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Shipping Address *"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#714B67] focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Delivery instructions (optional)"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#714B67] focus:outline-none"
                    />
                  </form>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-slate-200 p-4">
                <button
                  type="submit"
                  form="storefront-checkout-form"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#714B67] py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#5E3C55] disabled:opacity-50"
                >
                  {submitting
                    ? "Placing Order..."
                    : `Place Order (${formatCurrency(cartTotals.totalCents)})`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
