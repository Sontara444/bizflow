import { z } from "zod";
import { MANUAL_MOVEMENT_TYPES } from "@/modules/inventory/inventory.types";

export const adjustStockSchema = z.object({
  productId: z.string().trim().min(1, "Product is required."),
  type: z.enum(MANUAL_MOVEMENT_TYPES),
  quantityChange: z
    .number()
    .int("Quantity must be a whole number.")
    .refine((val) => val !== 0, "Quantity change cannot be zero."),
  note: z.string().trim().max(300).optional().default(""),
});

export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
