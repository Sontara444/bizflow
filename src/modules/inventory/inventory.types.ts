export const STOCK_MOVEMENT_TYPES = [
  "restock",
  "outbound",
  "reserve",
  "release",
  "adjustment",
] as const;

export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const MANUAL_MOVEMENT_TYPES = [
  "restock",
  "outbound",
  "adjustment",
] as const;

export type ManualMovementType = (typeof MANUAL_MOVEMENT_TYPES)[number];

export const MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  restock: "Restock",
  outbound: "Outbound",
  reserve: "Reserve",
  release: "Release",
  adjustment: "Adjustment",
};

export interface StockMovementDTO {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  type: StockMovementType;
  quantityChange: number;
  previousOnHand: number;
  newOnHand: number;
  referenceType:
    | "InitialStock"
    | "Manual"
    | "SalesOrder"
    | "PurchaseOrder"
    | "ManufacturingOrder"
    | "PosOrder";
  referenceLabel: string;
  note: string;
  performedById: string;
  performedByName: string;
  createdAt: string;
}
