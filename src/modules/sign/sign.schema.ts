import { z } from "zod";
import { SIGN_CATEGORIES, SIGN_STATUSES } from "@/modules/sign/sign.types";

const objectIdPattern = /^[a-f\d]{24}$/i;

export const createSignatureRequestSchema = z.object({
  title: z.string().trim().min(2, "Agreement title is required").max(180),
  category: z.enum(SIGN_CATEGORIES).default("sales_contract"),
  status: z.enum(["draft", "sent"]).default("sent"),
  signerName: z.string().trim().min(2, "Signer name is required").max(120),
  signerEmail: z.string().trim().email("Valid signer email is required"),
  customerId: z
    .string()
    .regex(objectIdPattern, "Invalid customer ID")
    .nullable()
    .optional(),
  documentId: z
    .string()
    .regex(objectIdPattern, "Invalid vault document ID")
    .nullable()
    .optional(),
  termsText: z
    .string()
    .trim()
    .min(5, "Provide agreement summary or clauses")
    .max(20000),
  expiresAt: z.string().nullable().optional(),
});

export const updateSignatureRequestSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  category: z.enum(SIGN_CATEGORIES).optional(),
  status: z.enum(SIGN_STATUSES).optional(),
  signerName: z.string().trim().min(2).max(120).optional(),
  signerEmail: z.string().trim().email().optional(),
  termsText: z.string().trim().min(5).max(20000).optional(),
  expiresAt: z.string().nullable().optional(),
});

export const completeSignatureSchema = z.object({
  action: z.enum(["sign", "decline"]),
  signatureText: z.string().trim().min(2).max(120).optional(),
  signatureImageUrl: z.string().max(400_000).nullable().optional(),
  reason: z.string().trim().max(300).optional(),
});

export type CreateSignatureRequestInput = z.infer<
  typeof createSignatureRequestSchema
>;
export type UpdateSignatureRequestInput = z.infer<
  typeof updateSignatureRequestSchema
>;
export type CompleteSignatureInput = z.infer<typeof completeSignatureSchema>;
