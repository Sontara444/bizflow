export const BILLING_INTERVALS = ["monthly", "quarterly", "yearly"] as const;

export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export const BILLING_INTERVAL_LABELS: Record<BillingInterval, string> = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
};

export const SUBSCRIPTION_STATUSES = [
  "draft",
  "active",
  "paused",
  "cancelled",
] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  draft: "Draft",
  active: "Active",
  paused: "Paused",
  cancelled: "Cancelled",
};

export interface SubscriptionLineDTO {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface RenewalRecordDTO {
  invoiceId: string;
  invoiceNumber: string;
  salesOrderId: string;
  amountCents: number;
  billedAt: string;
}

export interface SubscriptionDTO {
  id: string;
  subscriptionCode: string;
  planName: string;
  customerId: string;
  customerName: string;
  customerCompany: string;
  salespersonId: string;
  salespersonName: string;
  status: SubscriptionStatus;
  billingInterval: BillingInterval;
  startDate: string;
  nextBillingDate: string;
  items: SubscriptionLineDTO[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  mrrCents: number;
  notes: string;
  renewalHistory: RenewalRecordDTO[];
  createdAt: string;
  updatedAt: string;
}
