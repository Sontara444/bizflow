import { z } from "zod";

export const createVendorSchema = z.object({
  name: z.string().trim().min(2, "Vendor name is required.").max(140),
  email: z.string().trim().email("Invalid email.").or(z.literal("")).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  address: z.string().trim().max(240).optional().default(""),
  paymentTerms: z.string().trim().max(80).optional().default("Net 30 Days"),
});

const purchaseLineInputSchema = z.object({
  productId: z.string().trim().min(1, "Select a product."),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1."),
  unitCostCents: z.coerce.number().int().min(1, "Unit cost must be > $0.00.").optional(),
});

export const createPurchaseOrderSchema = z.object({
  vendorId: z.string().trim().min(1, "Select a vendor."),
  expectedDate: z.string().trim().optional(),
  taxRatePercent: z.coerce.number().min(0).max(50).optional().default(10),
  notes: z.string().trim().max(500).optional().default(""),
  items: z.array(purchaseLineInputSchema).min(1, "Add at least one line item."),
});

export const updatePurchaseOrderSchema = z.object({
  vendorId: z.string().trim().min(1).optional(),
  expectedDate: z.string().trim().optional(),
  taxRatePercent: z.coerce.number().min(0).max(50).optional(),
  notes: z.string().trim().max(500).optional(),
  items: z.array(purchaseLineInputSchema).min(1).optional(),
});

export const purchaseTransitionSchema = z.object({
  action: z.enum(["send", "confirm", "receive", "bill", "cancel"]),
});

export type CreateVendorInput = z.infer<typeof createVendorSchema>;
export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;
export type UpdatePurchaseOrderInput = z.infer<typeof updatePurchaseOrderSchema>;
export type PurchaseTransitionInput = z.infer<typeof purchaseTransitionSchema>;
