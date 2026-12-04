import { z } from "zod";
import { PAYMENT_METHODS } from "@/modules/invoices/invoice.types";

export const createInvoiceSchema = z.object({
  salesOrderId: z.string().trim().min(1, "Sales order is required."),
  dueDays: z
    .number()
    .int("Due days must be a whole number.")
    .min(1, "Due days must be at least 1.")
    .max(180, "Due days cannot exceed 180.")
    .default(14),
  sendImmediately: z.boolean().optional().default(true),
  notes: z.string().trim().max(500).optional().default(""),
});

export const updateDraftInvoiceSchema = z.object({
  dueDate: z.string().min(1, "Due date is required.").optional(),
  notes: z.string().trim().max(500).optional(),
});

export const recordPaymentSchema = z.object({
  amountCents: z
    .number()
    .int("Payment amount must be stored in integer cents.")
    .min(1, "Payment amount must be greater than $0.00."),
  method: z.enum(PAYMENT_METHODS).default("bank_transfer"),
  referenceNote: z.string().trim().max(300).optional().default(""),
  paidAt: z.string().datetime().optional(),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type UpdateDraftInvoiceInput = z.infer<typeof updateDraftInvoiceSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
