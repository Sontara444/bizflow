import { z } from "zod";
import { POS_PAYMENT_METHODS } from "@/modules/pos/pos.types";

export const openPosSessionSchema = z.object({
  registerName: z.string().trim().min(2).max(80).optional().default("Main Counter"),
  openingFloatCents: z.coerce.number().int().min(0).optional().default(0),
});

export const closePosSessionSchema = z.object({
  closingCashCents: z.coerce.number().int().min(0),
});

const posOrderLineSchema = z.object({
  productId: z.string().trim().min(1, "Select a product."),
  quantity: z.coerce.number().int().min(1, "Quantity must be >= 1."),
  discountPercent: z.coerce.number().min(0).max(100).optional().default(0),
});

export const createPosOrderSchema = z.object({
  sessionId: z.string().trim().min(1, "Open a POS session first."),
  customerName: z.string().trim().max(120).optional().default("Walk-in Customer"),
  paymentMethod: z.enum(POS_PAYMENT_METHODS),
  taxRatePercent: z.coerce.number().min(0).max(50).optional().default(10),
  amountTenderedCents: z.coerce.number().int().min(0).optional(),
  items: z.array(posOrderLineSchema).min(1, "Cart cannot be empty."),
});

export type OpenPosSessionInput = z.infer<typeof openPosSessionSchema>;
export type ClosePosSessionInput = z.infer<typeof closePosSessionSchema>;
export type CreatePosOrderInput = z.infer<typeof createPosOrderSchema>;
