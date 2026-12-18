import type { InvoiceStatus } from "@/modules/invoices/invoice.types";

export const SALES_ORDER_STATUSES = [
  "quotation",
  "confirmed",
  "fulfilled",
  "cancelled",
] as const;

export type SalesOrderStatus = (typeof SALES_ORDER_STATUSES)[number];

export const SALES_STATUS_LABELS: Record<SalesOrderStatus, string> = {
  quotation: "Quotation",
  confirmed: "Confirmed",
  fulfilled: "Fulfilled",
  cancelled: "Cancelled",
};

export const SALES_ORDER_SORT_OPTIONS = [
  "date_desc",
  "date_asc",
  "amount_desc",
  "amount_asc",
] as const;

export type SalesOrderSortOption = (typeof SALES_ORDER_SORT_OPTIONS)[number];

export const SALES_ORDER_SORT_LABELS: Record<SalesOrderSortOption, string> = {
  date_desc: "Order Date: Newest First",
  date_asc: "Order Date: Oldest First",
  amount_desc: "Amount: High to Low",
  amount_asc: "Amount: Low to High",
};

export interface SalesOrderItemDTO {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface SalesOrderDTO {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerCompany: string;
  leadId: string | null;
  leadTitle: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  salespersonId: string;
  salespersonName: string;
  status: SalesOrderStatus;
  items: SalesOrderItemDTO[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  expectedAmountCents: number;
  notes: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  invoiceStatus: InvoiceStatus | null;
  orderDate: string;
  confirmedAt: string | null;
  fulfilledAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}
