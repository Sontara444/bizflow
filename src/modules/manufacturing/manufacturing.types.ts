export const MANUFACTURING_ORDER_STATUSES = [
  "draft",
  "confirmed",
  "in_progress",
  "done",
  "cancelled",
] as const;

export type ManufacturingOrderStatus =
  (typeof MANUFACTURING_ORDER_STATUSES)[number];

export const MO_STATUS_LABELS: Record<ManufacturingOrderStatus, string> = {
  draft: "Draft",
  confirmed: "Confirmed",
  in_progress: "In Progress",
  done: "Done",
  cancelled: "Cancelled",
};

export interface BomComponentDTO {
  productId: string;
  sku: string;
  name: string;
  quantityPerUnit: number;
  availableStock: number;
}

export interface BomDTO {
  id: string;
  bomCode: string;
  productId: string;
  productSku: string;
  productName: string;
  quantityProduced: number;
  components: BomComponentDTO[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ManufacturingComponentDTO {
  productId: string;
  sku: string;
  name: string;
  requiredQty: number;
  availableStock: number;
}

export interface ManufacturingOrderDTO {
  id: string;
  moNumber: string;
  productId: string;
  productSku: string;
  productName: string;
  bomId: string | null;
  bomCode: string | null;
  quantityToProduce: number;
  status: ManufacturingOrderStatus;
  scheduledDate: string;
  components: ManufacturingComponentDTO[];
  responsibleId: string;
  responsibleName: string;
  notes: string;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
