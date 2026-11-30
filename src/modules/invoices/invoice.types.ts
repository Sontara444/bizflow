export const INVOICE_STATUSES = [
  "draft",
  "sent",
  "partial",
  "paid",
  "overdue",
] as const;

export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  partial: "Partially Paid",
  paid: "Paid",
  overdue: "Overdue",
};

export const PAYMENT_METHODS = ["bank_transfer", "card", "cash"] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  bank_transfer: "Bank Transfer",
  card: "Card",
  cash: "Cash",
};

export interface InvoiceItemDTO {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface PaymentDTO {
  id: string;
  invoiceId: string;
  amountCents: number;
  method: PaymentMethod;
  referenceNote: string;
  paidAt: string;
  recordedById: string;
  recordedByName: string;
  createdAt: string;
}

export interface InvoiceDTO {
  id: string;
  invoiceNumber: string;
  salesOrderId: string;
  salesOrderNumber: string;
  customerId: string;
  customerName: string;
  customerCompany: string;
  status: InvoiceStatus;
  dueDate: string;
  sentAt: string | null;
  paidAt: string | null;
  items: InvoiceItemDTO[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  amountPaidCents: number;
  balanceDueCents: number;
  notes: string;
  createdById: string;
  createdByName: string;
  payments: PaymentDTO[];
  createdAt: string;
  updatedAt: string;
}
