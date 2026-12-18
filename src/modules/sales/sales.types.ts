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
