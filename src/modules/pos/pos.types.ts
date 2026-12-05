export const POS_PAYMENT_METHODS = ["cash", "card"] as const;

export type PosPaymentMethod = (typeof POS_PAYMENT_METHODS)[number];

export interface PosSessionDTO {
  id: string;
  sessionCode: string;
  registerName: string;
  cashierId: string;
  cashierName: string;
  status: "open" | "closed";
  openingFloatCents: number;
  closingCashCents: number | null;
  totalSalesCents: number;
  orderCount: number;
  openedAt: string;
  closedAt: string | null;
}

export interface PosOrderLineDTO {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  discountPercent: number;
  lineTotalCents: number;
}

export interface PosOrderDTO {
  id: string;
  receiptNumber: string;
  sessionId: string;
  sessionCode: string;
  cashierId: string;
  cashierName: string;
  customerName: string;
  paymentMethod: PosPaymentMethod;
  items: PosOrderLineDTO[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  amountTenderedCents: number;
  changeGivenCents: number;
  createdAt: string;
}
