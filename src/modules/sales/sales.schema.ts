import { z } from "zod";

export const salesOrderItemInputSchema = z.object({
  productId: z.string().trim().min(1, "Product is required."),
  quantity: z
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1."),
});

export const createSalesOrderSchema = z.object({
  customerId: z.string().trim().min(1, "Customer is required."),
  leadId: z.string().trim().optional().nullable(),
  taxRatePercent: z
    .number()
    .min(0, "Tax rate cannot be negative.")
    .max(50, "Tax rate cannot exceed 50%.")
    .default(0),
  notes: z.string().trim().max(500).optional().default(""),
  items: z
    .array(salesOrderItemInputSchema)
    .min(1, "Please add at least one product line item."),
});

export const updateSalesOrderSchema = createSalesOrderSchema;

export const transitionSalesOrderSchema = z.object({
  action: z.enum(["confirm", "fulfill", "cancel"]),
});

export const convertLeadToSalesOrderSchema = z.object({
  taxRatePercent: z
    .number()
    .min(0, "Tax rate cannot be negative.")
    .max(50, "Tax rate cannot exceed 50%.")
    .optional()
    .default(0),
  notes: z.string().trim().max(500).optional(),
  items: z.array(salesOrderItemInputSchema).optional().default([]),
});

export type CreateSalesOrderInput = z.infer<typeof createSalesOrderSchema>;
export type UpdateSalesOrderInput = z.infer<typeof updateSalesOrderSchema>;
export type ConvertLeadToSalesOrderInput = z.infer<
  typeof convertLeadToSalesOrderSchema
>;
export type SalesOrderAction = z.infer<
  typeof transitionSalesOrderSchema
>["action"];
