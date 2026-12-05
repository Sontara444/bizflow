export const PURCHASE_ORDER_STATUSES = [
  "rfq",
  "sent",
  "confirmed",
  "received",
  "billed",
  "cancelled",
] as const;

export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

export const PURCHASE_STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
  rfq: "RFQ",
  sent: "RFQ Sent",
  confirmed: "Purchase Order",
  received: "Received",
  billed: "Billed",
  cancelled: "Cancelled",
};

export interface VendorDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  paymentTerms: string;
  createdAt: string;
}

export interface PurchaseOrderLineDTO {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitCostCents: number;
  lineTotalCents: number;
}

export interface PurchaseOrderDTO {
  id: string;
  orderNumber: string;
  vendorId: string;
  vendorName: string;
  vendorAddress: string;
  buyerId: string;
  buyerName: string;
  status: PurchaseOrderStatus;
  expectedDate: string;
  items: PurchaseOrderLineDTO[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  notes: string;
  vendorBillId: string | null;
  vendorBillNumber: string | null;
  receivedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}
