import { z } from "zod";
import { ACCOUNT_TYPES } from "@/modules/accounting/account.model";
import { JOURNAL_CHANNELS } from "@/modules/accounting/accounting.types";

const billLineInputSchema = z.object({
  productSku: z.string().trim().min(1, "SKU is required.").max(40),
  productName: z.string().trim().min(1, "Item name is required.").max(120),
  account: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .optional()
    .default("600000 Expenses"),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1."),
  unitPriceCents: z.coerce
    .number()
    .int()
    .min(1, "Unit cost must be greater than $0.00."),
  taxPercent: z.coerce.number().min(0).max(50).optional().default(0),
});

export const createVendorBillSchema = z.object({
  vendorName: z.string().trim().min(2, "Vendor name is required.").max(140),
  vendorAddress: z.string().trim().max(240).optional().default(""),
  billReference: z.string().trim().max(80).optional().default(""),
  billDate: z.string().trim().optional(),
  dueDate: z.string().trim().optional(),
  paymentTerms: z
    .string()
    .trim()
    .max(80)
    .optional()
    .default("End of Following Month"),
  recipientBank: z
    .string()
    .trim()
    .max(120)
    .optional()
    .default("Primary Operating Account"),
  lines: z
    .array(billLineInputSchema)
    .min(1, "Add at least one bill line item."),
});

export const updateVendorBillSchema = z.object({
  vendorName: z.string().trim().min(2).max(140).optional(),
  vendorAddress: z.string().trim().max(240).optional(),
  billReference: z.string().trim().max(80).optional(),
  dueDate: z.string().trim().optional(),
  paymentTerms: z.string().trim().max(80).optional(),
  lines: z.array(billLineInputSchema).min(1).optional(),
});

export const billTransitionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("post") }),
  z.object({
    action: z.literal("pay"),
    amountCents: z.coerce.number().int().min(1).optional(),
    journal: z.enum(JOURNAL_CHANNELS).optional().default("bank"),
    referenceNote: z.string().trim().max(120).optional().default(""),
  }),
]);

export const createAccountSchema = z.object({
  code: z.string().trim().min(3, "Account code is required.").max(16),
  name: z.string().trim().min(2, "Account name is required.").max(100),
  type: z.enum(ACCOUNT_TYPES),
  reconcile: z.boolean().optional().default(false),
});

export const createBankTransactionSchema = z.object({
  label: z.string().trim().min(2, "Description is required.").max(140),
  partnerName: z.string().trim().max(120).optional().default(""),
  journal: z.enum(JOURNAL_CHANNELS),
  amountCents: z.coerce
    .number()
    .int()
    .refine((n) => n !== 0, "Amount cannot be $0.00."),
  reference: z.string().trim().max(80).optional().default(""),
  date: z.string().trim().optional(),
});

export const reconcileBankTransactionSchema = z.object({
  reconciled: z.boolean(),
});

export type CreateVendorBillInput = z.infer<typeof createVendorBillSchema>;
export type UpdateVendorBillInput = z.infer<typeof updateVendorBillSchema>;
export type BillTransitionInput = z.infer<typeof billTransitionSchema>;
export type CreateBankTransactionInput = z.infer<
  typeof createBankTransactionSchema
>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
