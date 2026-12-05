import { z } from "zod";

const bomComponentSchema = z.object({
  productId: z.string().trim().min(1, "Select component product."),
  quantityPerUnit: z.coerce.number().int().min(1, "Quantity must be >= 1."),
});

export const createBomSchema = z.object({
  productId: z.string().trim().min(1, "Select finished product."),
  quantityProduced: z.coerce.number().int().min(1).optional().default(1),
  components: z
    .array(bomComponentSchema)
    .min(1, "Add at least one raw component."),
  notes: z.string().trim().max(400).optional().default(""),
});

const moComponentInputSchema = z.object({
  productId: z.string().trim().min(1, "Select component product."),
  requiredQty: z.coerce.number().int().min(1, "Required qty must be >= 1."),
});

export const createManufacturingOrderSchema = z.object({
  productId: z.string().trim().min(1, "Select finished product."),
  bomId: z.string().trim().optional(),
  quantityToProduce: z.coerce
    .number()
    .int()
    .min(1, "Quantity to produce must be >= 1."),
  scheduledDate: z.string().trim().optional(),
  components: z
    .array(moComponentInputSchema)
    .min(1, "Add at least one raw material component.")
    .optional(),
  notes: z.string().trim().max(400).optional().default(""),
});

export const manufacturingTransitionSchema = z.object({
  action: z.enum(["confirm", "start", "complete", "cancel"]),
});

export type CreateBomInput = z.infer<typeof createBomSchema>;
export type CreateManufacturingOrderInput = z.infer<
  typeof createManufacturingOrderSchema
>;
export type ManufacturingTransitionInput = z.infer<
  typeof manufacturingTransitionSchema
>;
