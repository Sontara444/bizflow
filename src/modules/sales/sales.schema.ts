import { z } from "zod";
import {
  SALES_ORDER_SORT_OPTIONS,
  SALES_ORDER_STATUSES,
  type SalesOrderSortOption,
  type SalesOrderStatus,
} from "@/modules/sales/sales.types";

export const salesOrderItemInputSchema = z.object({
  productId: z.string().trim().min(1, "Product is required."),
  quantity: z
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1."),
});

export const createSalesOrderSchema = z.object({
  customerId: z.string().trim().min(1, "Customer is required."),
  leadId: z.string().trim().optional().nullable(),
  taxRatePercent: z
    .number()
    .min(0, "Tax rate cannot be negative.")
    .max(50, "Tax rate cannot exceed 50%.")
    .default(0),
  notes: z.string().trim().max(500).optional().default(""),
  items: z
    .array(salesOrderItemInputSchema)
    .min(1, "Please add at least one product line item."),
});

export const updateSalesOrderSchema = z.object({
  customerId: z.string().trim().min(1, "Customer is required."),
  leadId: z.string().trim().optional().nullable(),
  taxRatePercent: z
    .number()
    .min(0, "Tax rate cannot be negative.")
    .max(50, "Tax rate cannot exceed 50%.")
    .default(0),
  notes: z.string().trim().max(500).optional().default(""),
  items: z.array(salesOrderItemInputSchema),
});

export const transitionSalesOrderSchema = z.object({
  action: z.enum(["confirm", "fulfill", "cancel"]),
});

export const convertLeadToSalesOrderSchema = z.object({
  taxRatePercent: z
    .number()
    .min(0, "Tax rate cannot be negative.")
    .max(50, "Tax rate cannot exceed 50%.")
    .optional()
    .default(0),
  notes: z.string().trim().max(500).optional(),
  items: z.array(salesOrderItemInputSchema).optional().default([]),
});

const objectIdRegex = /^[a-fA-F0-9]{24}$/;
const dateYmdRegex = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarYmd(ymd: string): boolean {
  if (!dateYmdRegex.test(ymd)) return false;
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export interface ParsedSalesOrderListQuery {
  search?: string;
  status?: SalesOrderStatus | "all";
  customerId?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy: SalesOrderSortOption;
}

export function parseSalesOrderListQueryParams(
  searchParams: URLSearchParams
): ParsedSalesOrderListQuery {
  const errors: string[] = [];

  const rawSearch = searchParams.get("search")?.trim() ?? "";
  if (rawSearch.length > 120) {
    errors.push("Search query must be 120 characters or fewer.");
  }

  let status: SalesOrderStatus | "all" = "all";
  const rawStatus = searchParams.get("status")?.trim();
  if (rawStatus && rawStatus !== "all") {
    if (!(SALES_ORDER_STATUSES as readonly string[]).includes(rawStatus)) {
      errors.push("Invalid sales order status filter.");
    } else {
      status = rawStatus as SalesOrderStatus;
    }
  }

  const rawCustomer = searchParams.get("customerId")?.trim() ?? "";
  let customerId: string | undefined;
  if (rawCustomer && rawCustomer !== "all") {
    if (!objectIdRegex.test(rawCustomer)) {
      errors.push("Invalid customer ID filter.");
    } else {
      customerId = rawCustomer;
    }
  }

  const dateFrom = searchParams.get("dateFrom")?.trim() ?? "";
  if (dateFrom && !isValidCalendarYmd(dateFrom)) {
    errors.push("Invalid dateFrom filter (expected YYYY-MM-DD).");
  }

  const dateTo = searchParams.get("dateTo")?.trim() ?? "";
  if (dateTo && !isValidCalendarYmd(dateTo)) {
    errors.push("Invalid dateTo filter (expected YYYY-MM-DD).");
  }

  if (
    dateFrom &&
    dateTo &&
    isValidCalendarYmd(dateFrom) &&
    isValidCalendarYmd(dateTo) &&
    dateFrom > dateTo
  ) {
    errors.push("Date From cannot be later than Date To.");
  }

  let sortBy: SalesOrderSortOption = "date_desc";
  const rawSort = searchParams.get("sortBy")?.trim();
  if (rawSort) {
    if (!(SALES_ORDER_SORT_OPTIONS as readonly string[]).includes(rawSort)) {
      errors.push("Invalid sales order sortBy option.");
    } else {
      sortBy = rawSort as SalesOrderSortOption;
    }
  }

  if (errors.length > 0) {
    throw new z.ZodError(
      errors.map((message) => ({
        code: z.ZodIssueCode.custom,
        message,
        path: [],
      }))
    );
  }

  return {
    search: rawSearch || undefined,
    status,
    customerId,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    sortBy,
  };
}

export type CreateSalesOrderInput = z.infer<typeof createSalesOrderSchema>;
export type UpdateSalesOrderInput = z.infer<typeof updateSalesOrderSchema>;
export type ConvertLeadToSalesOrderInput = z.infer<
  typeof convertLeadToSalesOrderSchema
>;
export type SalesOrderAction = z.infer<
  typeof transitionSalesOrderSchema
>["action"];
