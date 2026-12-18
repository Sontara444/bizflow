"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  FileText,
  Handshake,
  Mail,
  PackageCheck,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShoppingCart,
  Trash2,
  User,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/format";
import type { CustomerDTO, LeadDTO } from "@/modules/crm/crm.types";
import {
  ROLE_LABELS,
  type WorkspaceUser,
} from "@/modules/employees/employee.types";
import { INVOICE_STATUS_LABELS } from "@/modules/invoices/invoice.types";
import type { ProductDTO } from "@/modules/products/product.types";
import {
  buildSalesApiQueryString,
  buildSalesUrlQueryString,
  hasActiveSalesFilters,
  SALES_FILTER_DEFAULTS,
  type SalesFilterState,
} from "@/modules/sales/sales-filters";
import {
  SALES_ORDER_SORT_LABELS,
  SALES_ORDER_SORT_OPTIONS,
  SALES_ORDER_STATUSES,
  SALES_STATUS_LABELS,
  type SalesOrderDTO,
  type SalesOrderSortOption,
  type SalesOrderStatus,
} from "@/modules/sales/sales.types";

interface SalesWorkspaceProps {
  currentUser: WorkspaceUser;
  initialOrders: SalesOrderDTO[];
  customers: CustomerDTO[];
  wonLeads: LeadDTO[];
  products: ProductDTO[];
  prefillCustomerId?: string;
  prefillLeadId?: string;
  initialSelectedOrderId?: string;
  initialFilters?: SalesFilterState;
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

async function requestOrdersFromApi(
  queryString = "",
  signal?: AbortSignal
): Promise<{ orders?: SalesOrderDTO[]; error?: string }> {
  const url = queryString
    ? `/api/sales/orders?${queryString}`
    : "/api/sales/orders";
  const res = await fetch(url, { cache: "no-store", signal });
  const data = (await res.json()) as {
    orders?: SalesOrderDTO[];
    error?: string;
  };
  if (!res.ok || !Array.isArray(data.orders)) {
    return {
      error: data.error ?? "Unable to load sales orders from the server.",
    };
  }
  return { orders: data.orders };
}

export function SalesWorkspace({
  currentUser,
  initialOrders,
  customers,
  wonLeads,
  products,
  prefillCustomerId,
  prefillLeadId,
  initialSelectedOrderId,
  initialFilters,
}: SalesWorkspaceProps) {
  const router = useRouter();
  const resolvedInitialFilters = initialFilters ?? SALES_FILTER_DEFAULTS;

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

  const [orders, setOrders] = useState<SalesOrderDTO[]>(initialOrders);
  const [prevInitialOrders, setPrevInitialOrders] =
    useState<SalesOrderDTO[]>(initialOrders);

  if (initialOrders !== prevInitialOrders) {
    setPrevInitialOrders(initialOrders);
    setOrders(initialOrders);
  }

  const [search, setSearch] = useState(resolvedInitialFilters.search);
  const [statusFilter, setStatusFilter] = useState<SalesOrderStatus | "all">(
    resolvedInitialFilters.status
  );
  const [customerFilterId, setCustomerFilterId] = useState<string>(
    resolvedInitialFilters.customerFilterId
  );
  const [dateFrom, setDateFrom] = useState<string>(
    resolvedInitialFilters.dateFrom
  );
  const [dateTo, setDateTo] = useState<string>(resolvedInitialFilters.dateTo);
  const [sortBy, setSortBy] = useState<SalesOrderSortOption>(
    resolvedInitialFilters.sortBy
  );

  const hasValidPrefillCustomer = Boolean(
    prefillCustomerId && customers.some((c) => c.id === prefillCustomerId)
  );
  const leadAlreadyConverted = Boolean(
    prefillLeadId && initialOrders.some((o) => o.leadId === prefillLeadId)
  );

  const [formMode, setFormMode] = useState<"create" | "edit" | null>(
    hasValidPrefillCustomer &&
      !leadAlreadyConverted &&
      (currentUser.role === "admin" || currentUser.role === "sales")
      ? "create"
      : null
  );
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(() =>
    initialSelectedOrderId &&
    initialOrders.some((o) => o.id === initialSelectedOrderId)
      ? initialSelectedOrderId
      : null
  );
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState(false);
  const [orderRowToDelete, setOrderRowToDelete] =
    useState<SalesOrderDTO | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState(
    hasValidPrefillCustomer ? prefillCustomerId! : (customers[0]?.id ?? "")
  );
  const [leadId, setLeadId] = useState(
    prefillLeadId && !leadAlreadyConverted ? prefillLeadId : ""
  );
  const [taxRate, setTaxRate] = useState("0");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<DraftLineItem[]>([
    { productId: activeProducts[0]?.id ?? "", quantity: "1" },
  ]);

  const canManageSales =
    currentUser.role === "admin" || currentUser.role === "sales";
  const canFulfill =
    currentUser.role === "admin" || currentUser.role === "warehouse";

  const syncSeqRef = useRef(0);
  const isInitialMountRef = useRef(true);

  const currentSalesState = useMemo<SalesFilterState>(
    () => ({
      search,
      status: statusFilter,
      customerFilterId,
      dateFrom,
      dateTo,
      sortBy,
    }),
    [search, statusFilter, customerFilterId, dateFrom, dateTo, sortBy]
  );

  const apiQueryString = useMemo(
    () => buildSalesApiQueryString(currentSalesState),
    [currentSalesState]
  );
  const urlQueryString = useMemo(
    () => buildSalesUrlQueryString(currentSalesState, selectedOrderId),
    [currentSalesState, selectedOrderId]
  );
  const isFiltered = useMemo(
    () => hasActiveSalesFilters(currentSalesState),
    [currentSalesState]
  );

  const dateValidationMessage =
    dateFrom && dateTo && dateFrom > dateTo
      ? "Date From cannot be later than Date To."
      : null;

  const apiQueryStringRef = useRef(apiQueryString);
  useEffect(() => {
    apiQueryStringRef.current = apiQueryString;
  }, [apiQueryString]);

  const fetchOrdersFromApi = useCallback(
    async (signal?: AbortSignal, queryOverride?: string) => {
      const seq = ++syncSeqRef.current;
      const query = queryOverride ?? apiQueryStringRef.current;
      try {
        const result = await requestOrdersFromApi(query, signal);
        if (seq !== syncSeqRef.current) return;
        if (result.orders) {
          setOrders(result.orders);
          setLoadError(null);
        } else {
          setLoadError(
            result.error ?? "Unable to load sales orders from the server."
          );
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (seq === syncSeqRef.current) {
          setLoadError("Unable to reach the Sales API to refresh orders.");
        }
      }
    },
    []
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (hasValidPrefillCustomer && formMode === "create" && !urlQueryString) {
      return;
    }
    const nextUrl = urlQueryString ? `/sales?${urlQueryString}` : "/sales";
    const currentRelative = `${window.location.pathname}${window.location.search}`;
    if (currentRelative !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [urlQueryString, hasValidPrefillCustomer, formMode]);

  useEffect(() => {
    const controller = new AbortController();
    const seq = ++syncSeqRef.current;
    const delayMs = isInitialMountRef.current ? 0 : 200;
    isInitialMountRef.current = false;

    const timer = window.setTimeout(() => {
      async function syncOrders() {
        try {
          const result = await requestOrdersFromApi(
            apiQueryString,
            controller.signal
          );
          if (seq !== syncSeqRef.current) return;
          if (result.orders) {
            setOrders(result.orders);
            setLoadError(null);
          } else {
            setLoadError(
              result.error ?? "Unable to load sales orders from the server."
            );
          }
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") {
            return;
          }
          if (seq === syncSeqRef.current) {
            setLoadError("Unable to reach the Sales API to refresh orders.");
          }
        }
      }
      void syncOrders();
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [apiQueryString]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void fetchOrdersFromApi();
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [fetchOrdersFromApi]);

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setCustomerFilterId("all");
    setDateFrom("");
    setDateTo("");
    setSortBy("date_desc");
  };

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const editingOrder = useMemo(
    () =>
      editingOrderId ? orders.find((o) => o.id === editingOrderId) ?? null : null,
    [orders, editingOrderId]
  );

  const filteredCustomer = useMemo(
    () =>
      customerFilterId !== "all"
        ? customers.find((c) => c.id === customerFilterId) ?? null
        : null,
    [customers, customerFilterId]
  );

  const availableWonLeads = useMemo(() => {
    const linkedLeadIds = new Set(
      orders
        .filter((o) => o.id !== editingOrderId && o.leadId)
        .map((o) => o.leadId as string)
    );
    return wonLeads.filter((l) => !linkedLeadIds.has(l.id));
  }, [orders, wonLeads, editingOrderId]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const safeDateTo = dateFrom && dateTo && dateTo < dateFrom ? "" : dateTo;
    const matching = orders.filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) return false;
      if (customerFilterId !== "all" && order.customerId !== customerFilterId) {
        return false;
      }
      const orderYmd = order.orderDate.slice(0, 10);
      if (dateFrom && orderYmd < dateFrom) return false;
      if (safeDateTo && orderYmd > safeDateTo) return false;
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.customerCompany.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.contactName.toLowerCase().includes(q) ||
        order.contactEmail.toLowerCase().includes(q) ||
        order.contactPhone.toLowerCase().includes(q) ||
        (order.leadTitle ?? "").toLowerCase().includes(q) ||
        order.salespersonName.toLowerCase().includes(q)
      );
    });

    return [...matching].sort((a, b) => {
      if (sortBy === "date_asc") {
        return a.createdAt.localeCompare(b.createdAt);
      }
      if (sortBy === "amount_desc") {
        const diff = b.totalCents - a.totalCents;
        return diff !== 0 ? diff : b.createdAt.localeCompare(a.createdAt);
      }
      if (sortBy === "amount_asc") {
        const diff = a.totalCents - b.totalCents;
        return diff !== 0 ? diff : b.createdAt.localeCompare(a.createdAt);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [
    orders,
    search,
    statusFilter,
    customerFilterId,
    dateFrom,
    dateTo,
    sortBy,
  ]);

  const filteredTotalCents = useMemo(
    () =>
      filteredOrders
        .filter((o) => o.status !== "cancelled")
        .reduce((sum, o) => sum + o.totalCents, 0),
    [filteredOrders]
  );

  const draftTotals = useMemo(() => {
    const productMap = new Map(activeProducts.map((p) => [p.id, p]));
    let subtotalCents = 0;

    if (lines.length === 0 && formMode === "edit" && editingOrder?.leadId) {
      subtotalCents = editingOrder.expectedAmountCents || editingOrder.subtotalCents;
    } else {
      for (const line of lines) {
        const product = productMap.get(line.productId);
        const qty = Math.max(0, parseInt(line.quantity || "0", 10));
        if (product && qty > 0) {
          subtotalCents += product.unitPriceCents * qty;
        }
      }
    }

    const rate = Math.min(50, Math.max(0, Number(taxRate) || 0));
    const taxCents = Math.round(subtotalCents * (rate / 100));
    return {
      subtotalCents,
      taxCents,
      totalCents: subtotalCents + taxCents,
    };
  }, [lines, activeProducts, taxRate, formMode, editingOrder]);

  const openCreateModal = (overrideCustomerId?: string) => {
    setCustomerId(overrideCustomerId || (customers[0]?.id ?? ""));
    setLeadId("");
    setTaxRate("0");
    setNotes("");
    setLines([{ productId: activeProducts[0]?.id ?? "", quantity: "1" }]);
    setEditingOrderId(null);
    setFormMode("create");
  };

  const openEditModal = (order: SalesOrderDTO) => {
    setCustomerId(order.customerId);
    setLeadId(order.leadId ?? "");
    setTaxRate(String(order.taxRatePercent));
    setNotes(order.notes);
    setLines(
      order.items.length > 0
        ? order.items.map((item) => ({
            productId: item.productId,
            quantity: String(item.quantity),
          }))
        : order.leadId
          ? []
          : [{ productId: activeProducts[0]?.id ?? "", quantity: "1" }]
    );
    setEditingOrderId(order.id);
    setSelectedOrderId(null);
    setFormMode("edit");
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

  const handleSaveQuotation = async (event: FormEvent<HTMLFormElement>) => {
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

    const allowEmptyCrmEdit = formMode === "edit" && Boolean(leadId);
    if (parsedItems.length === 0 && !allowEmptyCrmEdit) {
      toast.error("Please add at least one valid product and quantity.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customerId,
        leadId: leadId || null,
        taxRatePercent: Math.min(50, Math.max(0, Number(taxRate) || 0)),
        notes,
        items: parsedItems,
      };

      if (formMode === "create") {
        const res = await fetch("/api/sales/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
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
        setFormMode(null);
        setSelectedOrderId(data.order.id);
        setConfirmDeleteOrder(false);
        void fetchOrdersFromApi();
        router.refresh();
      } else if (formMode === "edit" && editingOrderId) {
        const res = await fetch(`/api/sales/orders/${editingOrderId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = (await res.json()) as {
          order?: SalesOrderDTO;
          error?: string;
        };
        if (!res.ok || !data.order) {
          toast.error(data.error ?? "Failed to update quotation.");
          return;
        }

        setOrders((prev) =>
          prev.map((o) => (o.id === data.order!.id ? data.order! : o))
        );
        toast.success(`Updated quotation ${data.order.orderNumber}.`);
        setFormMode(null);
        setSelectedOrderId(data.order.id);
        setConfirmDeleteOrder(false);
        void fetchOrdersFromApi();
        router.refresh();
      }
    } catch {
      toast.error("Network error while saving quotation.");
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
          data.order.items.length > 0
            ? `Confirmed ${data.order.orderNumber} and reserved inventory stock.`
            : `Confirmed Sales Order ${data.order.orderNumber}.`
        );
      } else if (action === "fulfill") {
        toast.success(
          `Fulfilled ${data.order.orderNumber} and deducted inventory stock.`
        );
      } else {
        toast.success(`Cancelled ${data.order.orderNumber}.`);
      }
      void fetchOrdersFromApi();
      router.refresh();
    } catch {
      toast.error("Network error while updating sales order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOrder = async (targetOrder?: SalesOrderDTO) => {
    const order = targetOrder ?? selectedOrder;
    if (!order) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/sales/orders/${order.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete order.");
        return;
      }
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      toast.success(`Deleted ${order.orderNumber}.`);
      if (selectedOrderId === order.id) {
        setSelectedOrderId(null);
      }
      setConfirmDeleteOrder(false);
      setOrderRowToDelete(null);
      void fetchOrdersFromApi();
      router.refresh();
    } catch {
      toast.error("Network error while deleting order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Odoo Top Module Sub-Navigation Strip */}
      <div className="bf-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="mr-3 flex items-center gap-2 border-r border-slate-200 pr-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-orange-500/15 text-orange-600">
              <ShoppingCart className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900">Sales</span>
          </div>

          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "all"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            All Orders ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("quotation")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "quotation"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Quotations (
            {orders.filter((o) => o.status === "quotation").length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("confirmed")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "confirmed"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            To Fulfill (
            {orders.filter((o) => o.status === "confirmed").length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("fulfilled")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "fulfilled"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Fulfilled (
            {orders.filter((o) => o.status === "fulfilled").length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("cancelled")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "cancelled"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Cancelled (
            {orders.filter((o) => o.status === "cancelled").length})
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>
            Shown Volume:{" "}
            <strong className="text-slate-900">
              {formatCurrency(filteredTotalCents)}
            </strong>
          </span>
        </div>
      </div>

      {!canManageSales && !canFulfill && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only sales view ({ROLE_LABELS[currentUser.role]}). Sales staff
            create/confirm orders and Warehouse staff fulfill them.
          </span>
        </div>
      )}

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void fetchOrdersFromApi()}
            className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* Odoo Control Panel */}
      <div className="bf-card space-y-3 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            {canManageSales && (
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
              >
                <Plus className="h-4 w-4" />
                <span>New Quotation</span>
              </button>
            )}
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {statusFilter === "all"
                  ? "Quotations & Sales Orders"
                  : SALES_STATUS_LABELS[statusFilter]}
              </p>
              <p className="text-[11px] text-slate-500">
                {filteredOrders.length} order(s)
                {isFiltered ? " matching" : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-1 flex-wrap items-center gap-2 lg:max-w-3xl lg:justify-end">
            <div className="flex min-h-9 min-w-[210px] flex-1 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 focus-within:border-[#714B67] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#714B67]/20">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              {statusFilter !== "all" && (
                <span className="inline-flex items-center gap-1 rounded bg-[#714B67] px-2 py-0.5 text-[11px] font-medium text-white">
                  <span>{SALES_STATUS_LABELS[statusFilter]}</span>
                  <button
                    type="button"
                    onClick={() => setStatusFilter("all")}
                    aria-label="Clear status filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              {filteredCustomer && (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-0.5 text-[11px] font-medium text-white">
                  <span>
                    {filteredCustomer.name || filteredCustomer.companyName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustomerFilterId("all")}
                    aria-label="Clear customer filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SO#, customer, email, opp, salesperson..."
                aria-label="Search sales orders"
                className="min-w-[140px] flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            {isFiltered && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Status, Customer, Date Range & Sort Toolbar */}
        <div className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as SalesOrderStatus | "all")
            }
            aria-label="Filter order status"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#714B67] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            {SALES_ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {SALES_STATUS_LABELS[status]}
              </option>
            ))}
          </select>

          <select
            value={customerFilterId}
            onChange={(e) => setCustomerFilterId(e.target.value)}
            aria-label="Filter by customer"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#714B67] focus:outline-none"
          >
            <option value="all">All Customers (Order History)</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.companyName && c.companyName !== c.name
                  ? ` (${c.companyName})`
                  : ""}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Order date from"
            title="Order date from"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#714B67] focus:outline-none"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Order date to"
            title="Order date to"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#714B67] focus:outline-none"
          />

          <div className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5">
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SalesOrderSortOption)}
              aria-label="Sort sales orders"
              className="h-full w-full bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
            >
              {SALES_ORDER_SORT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {SALES_ORDER_SORT_LABELS[opt]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {dateValidationMessage && (
          <p className="text-xs font-medium text-amber-700">
            {dateValidationMessage}
          </p>
        )}
      </div>

      {/* Customer-wise Order History Context Bar */}
      {filteredCustomer && (
        <div className="bf-card flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-[#714B67] px-4 py-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <Building2 className="h-4 w-4 text-[#714B67]" />
            <div>
              <p className="font-semibold text-slate-900">
                Customer Order History:{" "}
                <Link
                  href={`/crm/customers/${filteredCustomer.id}`}
                  className="text-[#714B67] hover:underline"
                >
                  {filteredCustomer.name}
                  {filteredCustomer.companyName &&
                  filteredCustomer.companyName !== filteredCustomer.name
                    ? ` (${filteredCustomer.companyName})`
                    : ""}
                </Link>
              </p>
              <p className="text-slate-500">
                {filteredOrders.length} matching order(s) &middot; Total Value:{" "}
                <strong className="text-slate-800">
                  {formatCurrency(filteredTotalCents)}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canManageSales && (
              <button
                type="button"
                onClick={() => openCreateModal(filteredCustomer.id)}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#714B67] px-3 text-xs font-medium text-white hover:bg-[#5E3D55]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Quote</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCustomerFilterId("all")}
              className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Show All Customers
            </button>
          </div>
        </div>
      )}

      {/* Orders Table */}
      <div className="bf-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Creation Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Salesperson</th>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    {orders.length === 0
                      ? "No quotations or sales orders yet. Click New Quotation to create one."
                      : "No sales orders match the current filters."}
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrderId(order.id);
                          setConfirmDeleteOrder(false);
                        }}
                        className="font-mono font-semibold text-[#714B67] hover:underline"
                      >
                        {order.orderNumber}
                      </button>
                    </td>

                    <td className="px-4 py-3 text-xs text-slate-500">
                      {order.orderDate.slice(0, 10)}
                    </td>

                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {order.customerCompany}
                      </p>
                      <p className="text-xs text-slate-500">
                        {order.customerName}
                      </p>
                      {order.leadId && order.leadTitle && (
                        <Link
                          href={`/crm/${order.leadId}`}
                          className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#714B67] hover:underline"
                        >
                          <Handshake className="h-3 w-3" />
                          <span>{order.leadTitle}</span>
                        </Link>
                      )}
                    </td>

                    <td className="px-4 py-3 text-slate-700">
                      {order.salespersonName}
                    </td>

                    <td className="px-4 py-3">
                      {order.invoiceNumber ? (
                        <Link
                          href={`/invoices?salesOrderId=${order.id}`}
                          className="inline-flex items-center gap-1 rounded bg-[#F5EFF3] px-2 py-0.5 font-mono text-xs font-medium text-[#714B67] hover:bg-[#ebd9e6]"
                        >
                          <FileText className="h-3 w-3" />
                          <span>{order.invoiceNumber}</span>
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">
                          Not billed
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(order.totalCents)}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          STATUS_BADGE_STYLES[order.status]
                        }`}
                      >
                        {SALES_STATUS_LABELS[order.status]}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrderId(order.id);
                            setConfirmDeleteOrder(false);
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Open
                        </button>
                        {canManageSales && order.status === "quotation" && (
                          <button
                            type="button"
                            onClick={() => openEditModal(order)}
                            title="Edit quotation"
                            aria-label={`Edit ${order.orderNumber}`}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canManageSales &&
                          (order.status === "quotation" ||
                            order.status === "cancelled") &&
                          !order.invoiceId && (
                            <button
                              type="button"
                              onClick={() => setOrderRowToDelete(order)}
                              title="Delete order"
                              aria-label={`Delete ${order.orderNumber}`}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create / Edit Quotation */}
      {formMode && (
        <div className="bf-modal-backdrop">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {formMode === "create"
                  ? "Create New Quotation"
                  : "Edit Quotation"}
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setFormMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {customers.length === 0 ||
            (activeProducts.length === 0 &&
              !(formMode === "edit" && Boolean(leadId))) ? (
              <div className="space-y-4 p-6 text-sm text-slate-600">
                <p>
                  To create a quotation, you need at least one{" "}
                  <Link
                    href="/crm"
                    className="font-medium text-[#714B67] hover:underline"
                  >
                    Customer
                  </Link>{" "}
                  and one active{" "}
                  <Link
                    href="/products"
                    className="font-medium text-[#714B67] hover:underline"
                  >
                    Product
                  </Link>
                  .
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setFormMode(null)}
                    className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSaveQuotation}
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
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                    >
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.companyName && c.companyName !== c.name
                            ? `${c.companyName} (${c.name})`
                            : c.name}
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
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                    >
                      <option value="">None</option>
                      {availableWonLeads.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title} ({l.companyName || l.contactName || "Won Deal"})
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
                    {activeProducts.length > 0 && (
                      <button
                        type="button"
                        onClick={addLineRow}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#714B67] hover:bg-[#F5EFF3]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Product</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {lines.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
                        Carrying over expected opportunity revenue (
                        <strong>{formatCurrency(draftTotals.subtotalCents)}</strong>
                        ). Click <strong>Add Product</strong> above to override
                        with SKU line items.
                      </div>
                    ) : (
                      lines.map((line, index) => (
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
                            className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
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
                              className="h-9 w-24 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                            />

                            {(lines.length > 1 ||
                              (formMode === "edit" && Boolean(leadId))) && (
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
                      ))
                    )}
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
                      className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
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
                      className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                    />
                  </div>
                </div>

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
                    onClick={() => !submitting && setFormMode(null)}
                    className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs hover:bg-[#5E3D55] disabled:opacity-60"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    <span>
                      {submitting
                        ? "Saving..."
                        : formMode === "create"
                          ? "Create Quotation"
                          : "Save Changes"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Odoo Order Form View with Statusbar */}
      {selectedOrder && (
        <div className="bf-modal-backdrop">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="font-mono text-lg font-semibold text-slate-900">
                  {selectedOrder.orderNumber}
                </h2>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  {selectedOrder.customerId ? (
                    <Link
                      href={`/crm/customers/${selectedOrder.customerId}`}
                      className="font-medium text-[#714B67] hover:underline"
                    >
                      {selectedOrder.customerCompany} (
                      {selectedOrder.customerName})
                    </Link>
                  ) : (
                    <span>
                      {selectedOrder.customerCompany} (
                      {selectedOrder.customerName})
                    </span>
                  )}
                  <span>&middot;</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-slate-400" />
                    {selectedOrder.orderDate.slice(0, 10)}
                  </span>
                  <span>&middot;</span>
                  <span>Salesperson: {selectedOrder.salespersonName}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {canManageSales && selectedOrder.status === "quotation" && (
                  <button
                    type="button"
                    onClick={() => openEditModal(selectedOrder)}
                    title="Edit quotation"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-[#F5EFF3] hover:text-[#714B67]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
                {canManageSales &&
                  (selectedOrder.status === "quotation" ||
                    selectedOrder.status === "cancelled") &&
                  !selectedOrder.invoiceId && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOrder((prev) => !prev)}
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
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-6 py-2.5">
              <div className="flex items-center gap-1.5 text-xs">
                {(["quotation", "confirmed", "fulfilled"] as const).map(
                  (step, idx) => {
                    const isCurrent = selectedOrder.status === step;
                    const isPassed =
                      (selectedOrder.status === "confirmed" && idx === 0) ||
                      (selectedOrder.status === "fulfilled" && idx < 2);
                    return (
                      <span
                        key={step}
                        className={`rounded-md px-2.5 py-1 font-medium ${
                          isCurrent
                            ? "bg-[#714B67] text-white"
                            : isPassed
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-white text-slate-400 border border-slate-200"
                        }`}
                      >
                        {SALES_STATUS_LABELS[step]}
                      </span>
                    );
                  }
                )}
                {selectedOrder.status === "cancelled" && (
                  <span className="rounded-md bg-rose-100 px-2.5 py-1 font-medium text-rose-700">
                    Cancelled
                  </span>
                )}
              </div>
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
                      onClick={() => void handleDeleteOrder()}
                      className="rounded-lg bg-rose-600 px-3 py-1 font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      Confirm Delete
                    </button>
                  </div>
                </div>
              )}

              {selectedOrder.leadId && selectedOrder.leadTitle && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#714B67]/20 bg-[#F5EFF3]/70 px-3.5 py-2.5 text-xs text-[#5E3D55]">
                  <div className="flex flex-wrap items-center gap-2">
                    <Handshake className="h-4 w-4 text-[#714B67]" />
                    <span>
                      Originating CRM Opportunity:{" "}
                      <strong>{selectedOrder.leadTitle}</strong>
                    </span>
                    {selectedOrder.expectedAmountCents > 0 && (
                      <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#714B67]">
                        Expected Revenue:{" "}
                        {formatCurrency(selectedOrder.expectedAmountCents)}
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/crm/${selectedOrder.leadId}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#714B67] hover:underline"
                  >
                    <span>Open Opportunity</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              )}

              {(selectedOrder.contactName ||
                selectedOrder.contactEmail ||
                selectedOrder.contactPhone) && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-600">
                  {selectedOrder.contactName && (
                    <span className="inline-flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-slate-400" />
                      <strong className="text-slate-800">
                        {selectedOrder.contactName}
                      </strong>
                    </span>
                  )}
                  {selectedOrder.contactEmail && (
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      <span>{selectedOrder.contactEmail}</span>
                    </span>
                  )}
                  {selectedOrder.contactPhone && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      <span>{selectedOrder.contactPhone}</span>
                    </span>
                  )}
                </div>
              )}

              {selectedOrder.invoiceNumber && (
                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs text-emerald-800">
                  <span>
                    Billed under Invoice{" "}
                    <strong className="font-mono">
                      {selectedOrder.invoiceNumber}
                    </strong>{" "}
                    (
                    {selectedOrder.invoiceStatus
                      ? INVOICE_STATUS_LABELS[selectedOrder.invoiceStatus]
                      : ""}
                    )
                  </span>
                  <Link
                    href={`/invoices?salesOrderId=${selectedOrder.id}`}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    View Invoice &rarr;
                  </Link>
                </div>
              )}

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
                    {selectedOrder.items.length === 0 ? (
                      <tr>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">
                            {selectedOrder.leadTitle ||
                              "CRM Opportunity Revenue Carryover"}
                          </p>
                          <span className="text-xs text-slate-500">
                            Converted directly from CRM opportunity expected
                            revenue
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600">
                          {formatCurrency(selectedOrder.subtotalCents)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-800">
                          1
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-slate-900">
                          {formatCurrency(selectedOrder.subtotalCents)}
                        </td>
                      </tr>
                    ) : (
                      selectedOrder.items.map((item) => (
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
                      ))
                    )}
                  </tbody>
                </table>
              </div>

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

              {(selectedOrder.confirmedAt ||
                selectedOrder.fulfilledAt ||
                selectedOrder.cancelledAt) && (
                <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                  {selectedOrder.confirmedAt && (
                    <span>
                      Confirmed: {selectedOrder.confirmedAt.slice(0, 10)}
                    </span>
                  )}
                  {selectedOrder.fulfilledAt && (
                    <span>
                      Fulfilled: {selectedOrder.fulfilledAt.slice(0, 10)}
                    </span>
                  )}
                  {selectedOrder.cancelledAt && (
                    <span>
                      Cancelled: {selectedOrder.cancelledAt.slice(0, 10)}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="text-xs text-slate-500">
                  {selectedOrder.status === "quotation" &&
                    (selectedOrder.items.length > 0
                      ? "Confirming reserves inventory units atomically."
                      : "Confirming converts this quotation into a confirmed Sales Order.")}
                  {selectedOrder.status === "confirmed" &&
                    (selectedOrder.items.length > 0
                      ? "Stock reserved. Ready for warehouse fulfillment."
                      : "Sales Order confirmed.")}
                  {selectedOrder.status === "fulfilled" &&
                    "Order fulfilled and stock deducted."}
                  {selectedOrder.status === "cancelled" && "Order cancelled."}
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
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-xs font-medium text-white shadow-xs hover:bg-[#5E3D55] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {selectedOrder.items.length > 0
                            ? "Confirm & Reserve Stock"
                            : "Confirm Sales Order"}
                        </span>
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
                    selectedOrder.status === "fulfilled") &&
                    !selectedOrder.invoiceId && (
                      <Link
                        href={`/invoices?salesOrderId=${selectedOrder.id}`}
                        className="inline-flex h-9 items-center rounded-lg bg-[#714B67] px-4 text-xs font-medium text-white hover:bg-[#5E3D55]"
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
      {/* Modal: Row Delete Sales Order Confirm */}
      {orderRowToDelete && (
        <div className="bf-modal-backdrop z-70">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete Sales Order?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Permanently delete{" "}
              <strong className="font-mono">
                {orderRowToDelete.orderNumber}
              </strong>
              ? Confirmed, fulfilled, or invoiced orders cannot be deleted.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setOrderRowToDelete(null)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeleteOrder(orderRowToDelete)}
                className="h-9 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? "Deleting..." : "Delete Order"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
