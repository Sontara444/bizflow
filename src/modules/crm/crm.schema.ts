import { z } from "zod";
import { LEAD_STAGES } from "@/modules/crm/crm.types";

export const createLeadSchema = z.object({
  title: z.string().trim().min(2, "Opportunity title is required.").max(140),
  contactName: z.string().trim().min(2, "Contact name is required.").max(120),
  contactEmail: z.string().trim().email("Please enter a valid contact email."),
  contactPhone: z.string().trim().max(30).optional().default(""),
  companyName: z.string().trim().min(2, "Company name is required.").max(140),
  estimatedValueCents: z
    .number()
    .int("Estimated value must be stored in integer cents.")
    .min(0, "Estimated value cannot be negative.")
    .default(0),
  priority: z.number().int().min(0).max(3).optional().default(1),
  stage: z.enum(LEAD_STAGES).optional().default("new"),
  assignedToId: z.string().trim().optional(),
});

export const updateLeadSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  contactName: z.string().trim().min(2).max(120).optional(),
  contactEmail: z.string().trim().email().optional(),
  contactPhone: z.string().trim().max(30).optional(),
  companyName: z.string().trim().min(2).max(140).optional(),
  estimatedValueCents: z.number().int().min(0).optional(),
  priority: z.number().int().min(0).max(3).optional(),
  stage: z.enum(LEAD_STAGES).optional(),
  assignedToId: z.string().trim().optional(),
});

export const addLeadNoteSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Note cannot be empty.")
    .max(600, "Note is too long."),
});

export const createCustomerSchema = z.object({
  name: z.string().trim().min(2, "Contact name is required.").max(120),
  companyName: z.string().trim().min(2, "Company name is required.").max(140),
  email: z.string().trim().email("Please enter a valid customer email."),
  phone: z.string().trim().max(30).optional().default(""),
  address: z.string().trim().max(300).optional().default(""),
});

export const updateCustomerSchema = z.object({
  name: z.string().trim().min(2, "Contact name is required.").max(120).optional(),
  companyName: z
    .string()
    .trim()
    .min(2, "Company name is required.")
    .max(140)
    .optional(),
  email: z.string().trim().email("Please enter a valid customer email.").optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(300).optional(),
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
