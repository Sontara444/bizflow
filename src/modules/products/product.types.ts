export const PRODUCT_CATEGORIES = [
  "Electronics",
  "Furniture",
  "Office Supplies",
  "Hardware",
  "Software",
  "Services",
  "Other",
] as const;

export interface ProductDTO {
  id: string;
  sku: string;
  name: string;
  category: string;
  description: string;
  unitPriceCents: number;
  costPriceCents: number;
  qtyOnHand: number;
  qtyReserved: number;
  qtyAvailable: number;
  reorderLevel: number;
  isLowStock: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
