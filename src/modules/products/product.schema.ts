import { z } from "zod";

export const createProductSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, "SKU must be at least 2 characters.")
    .max(40, "SKU is too long.")
    .transform((val) => val.toUpperCase()),
  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters.")
    .max(120, "Product name is too long."),
  category: z.string().trim().min(2, "Category is required."),
  description: z.string().trim().max(500).optional().default(""),
  unitPriceCents: z
    .number()
    .int("Unit price must be stored in integer cents.")
    .min(0, "Unit price cannot be negative."),
  costPriceCents: z
    .number()
    .int("Cost price must be stored in integer cents.")
    .min(0, "Cost price cannot be negative.")
    .default(0),
  initialStock: z
    .number()
    .int("Initial stock must be a whole number.")
    .min(0, "Initial stock cannot be negative.")
    .default(0),
  reorderLevel: z
    .number()
    .int("Reorder level must be a whole number.")
    .min(0, "Reorder level cannot be negative.")
    .default(5),
  isActive: z.boolean().optional().default(true),
});

export const updateProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters.")
    .max(120, "Product name is too long.")
    .optional(),
  category: z.string().trim().min(2, "Category is required.").optional(),
  description: z.string().trim().max(500).optional(),
  unitPriceCents: z
    .number()
    .int("Unit price must be stored in integer cents.")
    .min(0, "Unit price cannot be negative.")
    .optional(),
  costPriceCents: z
    .number()
    .int("Cost price must be stored in integer cents.")
    .min(0, "Cost price cannot be negative.")
    .optional(),
  reorderLevel: z
    .number()
    .int("Reorder level must be a whole number.")
    .min(0, "Reorder level cannot be negative.")
    .optional(),
  isActive: z.boolean().optional(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
