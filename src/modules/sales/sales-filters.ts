import {
  SALES_ORDER_SORT_OPTIONS,
  SALES_ORDER_STATUSES,
  type SalesOrderSortOption,
  type SalesOrderStatus,
} from "@/modules/sales/sales.types";

export interface SalesFilterState {
  search: string;
  status: SalesOrderStatus | "all";
  customerFilterId: string; // "all" or 24-hex ObjectId
  dateFrom: string;
  dateTo: string;
  sortBy: SalesOrderSortOption;
}

export const SALES_FILTER_DEFAULTS: SalesFilterState = {
  search: "",
  status: "all",
  customerFilterId: "all",
  dateFrom: "",
  dateTo: "",
  sortBy: "date_desc",
};

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseValidYmd(value: string | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (!YMD_REGEX.test(trimmed)) return "";
  const [y, m, d] = trimmed.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
    ? trimmed
    : "";
}

function firstParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const val = params[key];
  return Array.isArray(val) ? val[0] : val;
}

/**
 * Safely parses URL searchParams on `/sales` without throwing on invalid user URLs.
 */
export function parseSalesUrlSearchParams(
  rawParams: Record<string, string | string[] | undefined>
): SalesFilterState {
  const search = firstParam(rawParams, "search")?.slice(0, 120) ?? "";

  const rawStatus = firstParam(rawParams, "status");
  const status: SalesOrderStatus | "all" =
    rawStatus && (SALES_ORDER_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as SalesOrderStatus)
      : "all";

  const rawCustFilter = firstParam(rawParams, "customerFilter")?.trim() ?? "";
  const customerFilterId = OBJECT_ID_REGEX.test(rawCustFilter)
    ? rawCustFilter
    : "all";

  const dateFrom = parseValidYmd(firstParam(rawParams, "dateFrom"));
  const dateTo = parseValidYmd(firstParam(rawParams, "dateTo"));
  const safeDateTo = dateFrom && dateTo && dateTo < dateFrom ? "" : dateTo;

  const rawSort = firstParam(rawParams, "sort");
  const sortBy: SalesOrderSortOption =
    rawSort &&
    (SALES_ORDER_SORT_OPTIONS as readonly string[]).includes(rawSort)
      ? (rawSort as SalesOrderSortOption)
      : "date_desc";

  return {
    search,
    status,
    customerFilterId,
    dateFrom,
    dateTo: safeDateTo,
    sortBy,
  };
}

export function buildSalesUrlQueryString(
  state: SalesFilterState,
  selectedOrderId: string | null
): string {
  const params = new URLSearchParams();
  if (state.search.trim()) params.set("search", state.search.trim());
  if (state.status !== "all") params.set("status", state.status);
  if (state.customerFilterId !== "all") {
    params.set("customerFilter", state.customerFilterId);
  }
  if (state.dateFrom) params.set("dateFrom", state.dateFrom);
  if (state.dateTo) params.set("dateTo", state.dateTo);
  if (state.sortBy !== "date_desc") params.set("sort", state.sortBy);
  if (selectedOrderId) params.set("orderId", selectedOrderId);
  return params.toString();
}

export function buildSalesApiQueryString(state: SalesFilterState): string {
  const params = new URLSearchParams();
  if (state.search.trim()) params.set("search", state.search.trim());
  if (state.status !== "all") params.set("status", state.status);
  if (state.customerFilterId !== "all") {
    params.set("customerId", state.customerFilterId);
  }
  if (state.dateFrom) params.set("dateFrom", state.dateFrom);
  if (state.dateTo && (!state.dateFrom || state.dateTo >= state.dateFrom)) {
    params.set("dateTo", state.dateTo);
  }
  if (state.sortBy !== "date_desc") params.set("sortBy", state.sortBy);
  return params.toString();
}

export function hasActiveSalesFilters(state: SalesFilterState): boolean {
  return (
    state.search.trim().length > 0 ||
    state.status !== "all" ||
    state.customerFilterId !== "all" ||
    state.dateFrom.length > 0 ||
    state.dateTo.length > 0 ||
    state.sortBy !== "date_desc"
  );
}
