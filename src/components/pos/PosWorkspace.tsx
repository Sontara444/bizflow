"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Boxes,
  CheckCircle2,
  CreditCard,
  History,
  Lock,
  Minus,
  Plus,
  Printer,
  Receipt,
  Search,
  Shield,
  ShoppingCart,
  Store,
  Trash2,
  Unlock,
  X,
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
import type {
  PosOrderDTO,
  PosPaymentMethod,
  PosSessionDTO,
} from "@/modules/pos/pos.types";
import type { ProductDTO } from "@/modules/products/product.types";

interface PosWorkspaceProps {
  currentUser: EmployeeDTO;
  initialSessions: PosSessionDTO[];
  initialOrders: PosOrderDTO[];
  initialProducts: ProductDTO[];
}

interface CartItem {
  productId: string;
  sku: string;
  name: string;
  unitPriceCents: number;
  maxAvailable: number;
  quantity: number;
  discountPercent: number;
}

const SHORT_DATETIME = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

function formatDateTime(iso: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : SHORT_DATETIME.format(d);
}

export function PosWorkspace({
  currentUser,
  initialSessions,
  initialOrders,
  initialProducts,
}: PosWorkspaceProps) {
  const router = useRouter();
  const canOperate =
    currentUser.role === "admin" || currentUser.role === "sales";

  const [sessions, setSessions] = useState<PosSessionDTO[]>(initialSessions);
  const [orders, setOrders] = useState<PosOrderDTO[]>(initialOrders);
  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [view, setView] = useState<"register" | "orders" | "sessions">(
    "register"
  );

  // Active open session selection
  const openSessions = useMemo(
    () => sessions.filter((s) => s.status === "open"),
    [sessions]
  );
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    () => initialSessions.find((s) => s.status === "open")?.id ?? ""
  );

  const activeSession = useMemo(
    () =>
      openSessions.find((s) => s.id === selectedSessionId) ??
      openSessions[0] ??
      null,
    [openSessions, selectedSessionId]
  );

  // Register filters & cart state
  const [productSearch, setProductSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState("Walk-in Customer");
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>("cash");
  const [taxRateInput, setTaxRateInput] = useState("10");
  const [tenderedInput, setTenderedInput] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Orders view filters
  const [orderSearch, setOrderSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<"all" | PosPaymentMethod>(
    "all"
  );

  // Modals
  const [openModalOpen, setOpenModalOpen] = useState(false);
  const [registerNameInput, setRegisterNameInput] = useState("Main Counter");
  const [openingFloatInput, setOpeningFloatInput] = useState("100.00");

  const [closeModalSession, setCloseModalSession] =
    useState<PosSessionDTO | null>(null);
  const [closingCashInput, setClosingCashInput] = useState("0.00");

  const [receiptOrder, setReceiptOrder] = useState<PosOrderDTO | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)
      );
    });
  }, [products, productSearch, categoryFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (paymentFilter !== "all" && o.paymentMethod !== paymentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.receiptNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.sessionCode.toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, paymentFilter]);

  const taxRatePercent = useMemo(() => {
    const num = Number(taxRateInput);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Math.min(50, num);
  }, [taxRateInput]);

  const cartTotals = useMemo(() => {
    const subtotalCents = cart.reduce((sum, item) => {
      const lineTotal = Math.round(
        item.unitPriceCents * item.quantity * (1 - item.discountPercent / 100)
      );
      return sum + lineTotal;
    }, 0);
    const taxCents = Math.round(subtotalCents * (taxRatePercent / 100));
    const totalCents = subtotalCents + taxCents;
    const tenderedCents =
      tenderedInput.trim() === ""
        ? totalCents
        : dollarsToCents(tenderedInput);
    const changeCents =
      paymentMethod === "cash" ? Math.max(0, tenderedCents - totalCents) : 0;

    return {
      subtotalCents,
      taxCents,
      totalCents,
      tenderedCents,
      changeCents,
    };
  }, [cart, taxRatePercent, tenderedInput, paymentMethod]);

  function addToCart(product: ProductDTO) {
    if (!canOperate) return;
    if (product.qtyAvailable <= 0) {
      toast.error(`${product.name} is out of stock.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.qtyAvailable) {
          toast.error(
            `Maximum available stock reached for ${product.sku} (${product.qtyAvailable}).`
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
          discountPercent: 0,
        },
      ];
    });
  }

  function updateCartQty(productId: string, nextQty: number) {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) => {
        if (i.productId !== productId) return i;
        const clamped = Math.min(nextQty, i.maxAvailable);
        if (nextQty > i.maxAvailable) {
          toast.error(`Only ${i.maxAvailable} units available for ${i.sku}.`);
        }
        return { ...i, quantity: clamped };
      })
    );
  }

  function updateCartDiscount(productId: string, value: string) {
    const numeric = Number(value);
    const clamped = Number.isFinite(numeric)
      ? Math.max(0, Math.min(100, numeric))
      : 0;
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, discountPercent: clamped } : i
      )
    );
  }

  function removeFromCart(productId: string) {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }

  async function handleOpenSession(e: FormEvent) {
    e.preventDefault();
    if (!canOperate || submitting) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/pos/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registerName: registerNameInput.trim() || "Main Counter",
          openingFloatCents: dollarsToCents(openingFloatInput || "0"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to open POS session.");
        return;
      }

      const created: PosSessionDTO = data.session;
      setSessions((prev) => [created, ...prev]);
      setSelectedSessionId(created.id);
      setOpenModalOpen(false);
      toast.success(`Session ${created.sessionCode} opened.`);
      router.refresh();
    } catch {
      toast.error("Network error while opening session.");
    } finally {
      setSubmitting(false);
    }
  }

  function startCloseSessionModal(session: PosSessionDTO) {
    const cashOrdersTotal = orders
      .filter((o) => o.sessionId === session.id && o.paymentMethod === "cash")
      .reduce((sum, o) => sum + o.totalCents, 0);
    const expectedCash = session.openingFloatCents + cashOrdersTotal;
    setClosingCashInput(centsToDollarsInput(expectedCash));
    setCloseModalSession(session);
  }

  async function handleCloseSession(e: FormEvent) {
    e.preventDefault();
    if (!canOperate || !closeModalSession || submitting) return;

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/pos/sessions/${closeModalSession.id}/close`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            closingCashCents: dollarsToCents(closingCashInput || "0"),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to close session.");
        return;
      }

      const updated: PosSessionDTO = data.session;
      setSessions((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      if (selectedSessionId === updated.id) {
        const nextOpen = sessions.find(
          (s) => s.id !== updated.id && s.status === "open"
        );
        setSelectedSessionId(nextOpen?.id ?? "");
      }
      setCloseModalSession(null);
      toast.success(`Session ${updated.sessionCode} closed.`);
      router.refresh();
    } catch {
      toast.error("Network error while closing session.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckout() {
    if (!canOperate || !activeSession || cart.length === 0 || submitting) {
      return;
    }

    if (
      paymentMethod === "cash" &&
      cartTotals.tenderedCents < cartTotals.totalCents
    ) {
      toast.error("Cash tendered must be at least the total due.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/pos/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSession.id,
          customerName: customerName.trim() || "Walk-in Customer",
          paymentMethod,
          taxRatePercent,
          amountTenderedCents:
            paymentMethod === "cash"
              ? cartTotals.tenderedCents
              : cartTotals.totalCents,
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            discountPercent: item.discountPercent,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Checkout failed.");
        return;
      }

      const createdOrder: PosOrderDTO = data.order;

      // Update local stock balances immediately
      const soldByProduct = new Map<string, number>();
      for (const line of cart) {
        soldByProduct.set(
          line.productId,
          (soldByProduct.get(line.productId) ?? 0) + line.quantity
        );
      }

      setProducts((prev) =>
        prev.map((p) => {
          const sold = soldByProduct.get(p.id);
          if (!sold) return p;
          const nextOnHand = Math.max(0, p.qtyOnHand - sold);
          const nextAvail = Math.max(0, nextOnHand - p.qtyReserved);
          return {
            ...p,
            qtyOnHand: nextOnHand,
            qtyAvailable: nextAvail,
            isLowStock: nextAvail <= p.reorderLevel,
          };
        })
      );

      setOrders((prev) => [createdOrder, ...prev]);
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id
            ? {
                ...s,
                totalSalesCents: s.totalSalesCents + createdOrder.totalCents,
                orderCount: s.orderCount + 1,
              }
            : s
        )
      );

      setCart([]);
      setTenderedInput("");
      setCustomerName("Walk-in Customer");
      setReceiptOrder(createdOrder);
      toast.success(
        `Sale ${createdOrder.receiptNumber} completed (${formatCurrency(createdOrder.totalCents)}).`
      );
      router.refresh();
    } catch {
      toast.error("Network error while completing checkout.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Control Panel Header */}
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#714B67] text-white">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold text-slate-900">
                  Point of Sale
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  <Shield className="h-3 w-3 text-[#714B67]" />
                  {ROLE_LABELS[currentUser.role]}
                </span>
                {activeSession ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                    <Unlock className="h-3 w-3" />
                    {activeSession.sessionCode} ({activeSession.registerName})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                    <Lock className="h-3 w-3" />
                    No Open Session
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Counter checkout with live Inventory deduction and Accounting cash/bank entries.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/inventory"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Boxes className="h-3.5 w-3.5 text-[#714B67]" />
              Inventory
            </Link>
            <Link
              href="/accounting"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Banknote className="h-3.5 w-3.5 text-[#714B67]" />
              Accounting
            </Link>
            {canOperate && activeSession && (
              <button
                type="button"
                onClick={() => startCloseSessionModal(activeSession)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
              >
                <Lock className="h-3.5 w-3.5" />
                Close Register
              </button>
            )}
            {canOperate && (
              <button
                type="button"
                onClick={() => setOpenModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#714B67] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#5E3C55]"
              >
                <Plus className="h-3.5 w-3.5" />
                Open Session
              </button>
            )}
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setView("register")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                view === "register"
                  ? "bg-white text-[#714B67] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              Register Terminal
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
              <Receipt className="h-3.5 w-3.5" />
              Orders & Receipts ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setView("sessions")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                view === "sessions"
                  ? "bg-white text-[#714B67] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Sessions ({sessions.length})
            </button>
          </div>

          {openSessions.length > 1 && view === "register" && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">Active Register:</span>
              <select
                value={activeSession?.id ?? ""}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
              >
                {openSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.sessionCode} — {s.registerName}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* View 1: POS Register */}
      {view === "register" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left 7 cols: Search + Categories + Product Tiles */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Scan SKU or search products..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#714B67] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryFilter("all")}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    categoryFilter === "all"
                      ? "bg-[#714B67] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  All Products
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      categoryFilter === cat
                        ? "bg-[#714B67] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                No matching active products found. Add products in{" "}
                <Link
                  href="/products"
                  className="font-medium text-[#714B67] underline"
                >
                  Products Catalog
                </Link>
                .
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProducts.map((product) => {
                  const outOfStock = product.qtyAvailable <= 0;
                  return (
                    <button
                      key={product.id}
                      type="button"
                      disabled={outOfStock || !canOperate}
                      onClick={() => addToCart(product)}
                      className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                        outOfStock
                          ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60"
                          : "border-slate-200 bg-white hover:border-[#714B67] hover:shadow-md active:scale-[0.99]"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                            {product.sku}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              outOfStock
                                ? "bg-rose-100 text-rose-700"
                                : product.isLowStock
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {outOfStock
                              ? "Out of Stock"
                              : `${product.qtyAvailable} avail`}
                          </span>
                        </div>
                        <p className="mt-2 line-clamp-2 text-sm font-semibold text-slate-900 group-hover:text-[#714B67]">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {product.category}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                        <span className="text-base font-bold text-slate-900">
                          {formatCurrency(product.unitPriceCents)}
                        </span>
                        {!outOfStock && canOperate && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#714B67]">
                            <Plus className="h-3.5 w-3.5" />
                            Add
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right 5 cols: Cart & Payment Checkout */}
          <div className="lg:col-span-5">
            <div className="sticky top-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              {!activeSession && (
                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-amber-900">
                        Register session is closed
                      </p>
                      <p className="mt-0.5 text-xs text-amber-800">
                        Open a POS session to start ringing up customer orders.
                      </p>
                    </div>
                    {canOperate && (
                      <button
                        type="button"
                        onClick={() => setOpenModalOpen(true)}
                        className="shrink-0 rounded-md bg-[#714B67] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#5E3C55]"
                      >
                        Open Session
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Current Ticket ({cart.reduce((s, i) => s + i.quantity, 0)}{" "}
                  items)
                </h2>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-xs font-medium text-rose-600 hover:text-rose-700"
                  >
                    Clear Cart
                  </button>
                )}
              </div>

              <div className="mt-3">
                <label className="block text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Customer
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in Customer"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                />
              </div>

              {/* Cart Items */}
              <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                {cart.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                    Click a product tile on the left to add items.
                  </div>
                ) : (
                  cart.map((item) => {
                    const lineTotal = Math.round(
                      item.unitPriceCents *
                        item.quantity *
                        (1 - item.discountPercent / 100)
                    );
                    return (
                      <div
                        key={item.productId}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-slate-900">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {item.sku} · {formatCurrency(item.unitPriceCents)}{" "}
                              each
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              {formatCurrency(lineTotal)}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.productId)}
                              className="text-slate-400 hover:text-rose-600"
                              aria-label="Remove item"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-md border border-slate-200 bg-white">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.productId, item.quantity - 1)
                              }
                              className="px-2 py-1 text-slate-600 hover:bg-slate-100"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[28px] text-center text-xs font-semibold text-slate-900">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.productId, item.quantity + 1)
                              }
                              className="px-2 py-1 text-slate-600 hover:bg-slate-100"
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
                            <span>Disc %</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={item.discountPercent}
                              onChange={(e) =>
                                updateCartDiscount(
                                  item.productId,
                                  e.target.value
                                )
                              }
                              className="w-14 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-right text-xs text-slate-900"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Totals & Tax */}
              <div className="mt-4 space-y-1.5 border-t border-slate-200 pt-3 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrency(cartTotals.subtotalCents)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <span>Tax %</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      step="0.5"
                      value={taxRateInput}
                      onChange={(e) => setTaxRateInput(e.target.value)}
                      className="w-14 rounded border border-slate-200 px-1.5 py-0.5 text-right text-xs text-slate-900"
                    />
                  </div>
                  <span className="font-medium text-slate-900">
                    {formatCurrency(cartTotals.taxCents)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-bold text-slate-900">
                  <span>Total Due</span>
                  <span className="text-[#714B67]">
                    {formatCurrency(cartTotals.totalCents)}
                  </span>
                </div>
              </div>

              {/* Payment Method */}
              <div className="mt-4 space-y-3 border-t border-slate-200 pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("cash")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition ${
                      paymentMethod === "cash"
                        ? "border-[#714B67] bg-[#F5EFF3] text-[#714B67]"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Banknote className="h-4 w-4" />
                    Cash
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("card")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition ${
                      paymentMethod === "card"
                        ? "border-[#714B67] bg-[#F5EFF3] text-[#714B67]"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <CreditCard className="h-4 w-4" />
                    Card
                  </button>
                </div>

                {paymentMethod === "cash" && (
                  <div className="space-y-2 rounded-lg bg-slate-50 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-slate-700">
                        Tendered ($)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={tenderedInput}
                        onChange={(e) => setTenderedInput(e.target.value)}
                        placeholder={centsToDollarsInput(cartTotals.totalCents)}
                        className="w-28 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-right text-xs font-semibold text-slate-900"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setTenderedInput(
                            centsToDollarsInput(cartTotals.totalCents)
                          )
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Exact
                      </button>
                      {[20, 50, 100].map((bill) => (
                        <button
                          key={bill}
                          type="button"
                          onClick={() => setTenderedInput(bill.toFixed(2))}
                          className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                        >
                          ${bill}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-600">Change Due</span>
                      <span className="text-emerald-700">
                        {formatCurrency(cartTotals.changeCents)}
                      </span>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={
                    !canOperate ||
                    !activeSession ||
                    cart.length === 0 ||
                    submitting ||
                    (paymentMethod === "cash" &&
                      cartTotals.tenderedCents < cartTotals.totalCents)
                  }
                  onClick={handleCheckout}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#714B67] py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5E3C55] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submitting
                    ? "Processing Sale..."
                    : `Complete Sale (${formatCurrency(cartTotals.totalCents)})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View 2: Orders & Receipts */}
      {view === "orders" && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-xs flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search receipt #, customer, session..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-900 focus:border-[#714B67] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(["all", "cash", "card"] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentFilter(method)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                    paymentFilter === method
                      ? "bg-[#714B67] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Receipt #</th>
                  <th className="px-4 py-3">Session</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No POS orders recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-[#714B67]">
                        {order.receiptNumber}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {order.sessionCode}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {order.customerName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {order.items.reduce((s, l) => s + l.quantity, 0)} units
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium capitalize ${
                            order.paymentMethod === "cash"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-indigo-50 text-indigo-700"
                          }`}
                        >
                          {order.paymentMethod}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatCurrency(order.totalCents)}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateTime(order.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setReceiptOrder(order)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Receipt className="h-3.5 w-3.5 text-[#714B67]" />
                          Receipt
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View 3: Sessions */}
      {view === "sessions" && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Session</th>
                  <th className="px-4 py-3">Register</th>
                  <th className="px-4 py-3">Cashier</th>
                  <th className="px-4 py-3">Opened</th>
                  <th className="px-4 py-3">Closed</th>
                  <th className="px-4 py-3 text-right">Opening Float</th>
                  <th className="px-4 py-3 text-right">Orders</th>
                  <th className="px-4 py-3 text-right">Total Sales</th>
                  <th className="px-4 py-3 text-right">Closing Cash</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No POS sessions created yet. Click &quot;Open Session&quot; to begin.
                    </td>
                  </tr>
                ) : (
                  sessions.map((session) => (
                    <tr key={session.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-[#714B67]">
                        {session.sessionCode}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {session.registerName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {session.cashierName}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateTime(session.openedAt)}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateTime(session.closedAt)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {formatCurrency(session.openingFloatCents)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-900">
                        {session.orderCount}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatCurrency(session.totalSalesCents)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {session.closingCashCents !== null
                          ? formatCurrency(session.closingCashCents)
                          : "-"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                            session.status === "open"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {session.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {session.status === "open" && canOperate && (
                          <button
                            type="button"
                            onClick={() => startCloseSessionModal(session)}
                            className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            Close
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Open Session Modal */}
      {openModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                Open POS Register Session
              </h3>
              <button
                type="button"
                onClick={() => setOpenModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleOpenSession} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Register Name
                </label>
                <input
                  type="text"
                  required
                  value={registerNameInput}
                  onChange={(e) => setRegisterNameInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Opening Cash Float ($)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={openingFloatInput}
                  onChange={(e) => setOpeningFloatInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpenModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5E3C55] disabled:opacity-50"
                >
                  {submitting ? "Opening..." : "Open Register"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Close Session Modal */}
      {closeModalSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                Close {closeModalSession.sessionCode}
              </h3>
              <button
                type="button"
                onClick={() => setCloseModalSession(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCloseSession} className="mt-4 space-y-4">
              <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                <div className="flex justify-between">
                  <span>Opening Float:</span>
                  <span className="font-semibold">
                    {formatCurrency(closeModalSession.openingFloatCents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Orders Recorded:</span>
                  <span className="font-semibold">
                    {closeModalSession.orderCount}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Total Session Sales:</span>
                  <span className="font-semibold text-[#714B67]">
                    {formatCurrency(closeModalSession.totalSalesCents)}
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Counted Closing Cash in Drawer ($)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={closingCashInput}
                  onChange={(e) => setClosingCashInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCloseModalSession(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {submitting ? "Closing..." : "Confirm Close"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <p className="text-sm font-bold uppercase tracking-wide text-[#714B67]">
                BizFlow ERP POS
              </p>
              <p className="mt-1 font-mono text-xs font-semibold text-slate-900">
                {receiptOrder.receiptNumber}
              </p>
              <p className="text-[11px] text-slate-500">
                {formatDateTime(receiptOrder.createdAt)} ·{" "}
                {receiptOrder.sessionCode}
              </p>
              <p className="text-[11px] text-slate-500">
                Cashier: {receiptOrder.cashierName} · Customer:{" "}
                {receiptOrder.customerName}
              </p>
            </div>

            <div className="my-3 space-y-2 border-b border-dashed border-slate-300 pb-3 text-xs">
              {receiptOrder.items.map((line, idx) => (
                <div
                  key={`${line.productId}-${idx}`}
                  className="flex justify-between gap-2"
                >
                  <div>
                    <p className="font-medium text-slate-900">{line.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {line.quantity} x {formatCurrency(line.unitPriceCents)}
                      {line.discountPercent > 0
                        ? ` (-${line.discountPercent}%)`
                        : ""}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(line.lineTotalCents)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(receiptOrder.subtotalCents)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Tax ({receiptOrder.taxRatePercent}%)</span>
                <span>{formatCurrency(receiptOrder.taxCents)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
                <span>Total</span>
                <span>{formatCurrency(receiptOrder.totalCents)}</span>
              </div>
              <div className="flex justify-between pt-1 text-slate-600 capitalize">
                <span>Paid ({receiptOrder.paymentMethod})</span>
                <span>{formatCurrency(receiptOrder.amountTenderedCents)}</span>
              </div>
              {receiptOrder.paymentMethod === "cash" && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Change</span>
                  <span>{formatCurrency(receiptOrder.changeGivenCents)}</span>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="rounded-lg bg-[#714B67] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#5E3C55]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
