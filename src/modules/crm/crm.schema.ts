import { z } from "zod";
import {
  CRM_ACTIVITY_STATUSES,
  CRM_ACTIVITY_TYPES,
  LEAD_STAGES,
} from "@/modules/crm/crm.types";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const optionalEmailSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || emailPattern.test(val),
    "Please enter a valid contact email."
  );

const optionalClosingDateSchema = z
  .string()
  .trim()
  .nullable()
  .refine(
    (val) =>
      val === null || val === "" || !Number.isNaN(new Date(val).getTime()),
    "Please enter a valid expected closing date."
  );

export const createLeadSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Opportunity title must be at least 2 characters.")
    .max(140, "Opportunity title is too long."),
  contactName: z.string().trim().max(120).optional().default(""),
  contactEmail: optionalEmailSchema.optional().default(""),
  contactPhone: z.string().trim().max(30).optional().default(""),
  companyName: z.string().trim().max(140).optional().default(""),
  estimatedValueCents: z
    .number()
    .int("Estimated value must be stored in integer cents.")
    .min(0, "Estimated value cannot be negative.")
    .default(0),
  probability: z
    .number()
    .min(0, "Probability must be between 0% and 100%.")
    .max(100, "Probability must be between 0% and 100%.")
    .optional(),
  expectedClosingDate: optionalClosingDateSchema.optional(),
  priority: z.number().int().min(0).max(3).optional().default(1),
  stage: z.enum(LEAD_STAGES).optional().default("new"),
  description: z.string().trim().max(2000).optional().default(""),
  assignedToId: z.string().trim().optional(),
});

export const updateLeadSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Opportunity title must be at least 2 characters.")
    .max(140)
    .optional(),
  contactName: z.string().trim().max(120).optional(),
  contactEmail: optionalEmailSchema.optional(),
  contactPhone: z.string().trim().max(30).optional(),
  companyName: z.string().trim().max(140).optional(),
  estimatedValueCents: z.number().int().min(0).optional(),
  probability: z.number().min(0).max(100).optional(),
  expectedClosingDate: optionalClosingDateSchema.optional(),
  priority: z.number().int().min(0).max(3).optional(),
  stage: z.enum(LEAD_STAGES).optional(),
  description: z.string().trim().max(2000).optional(),
  assignedToId: z.string().trim().optional(),
});

export const addLeadNoteSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Note cannot be empty.")
    .max(600, "Note is too long."),
});

export const updateLeadNoteSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Note cannot be empty.")
    .max(600, "Note is too long."),
});

const dateYmdRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeHmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const createActivitySchema = z.object({
  activityType: z.enum(CRM_ACTIVITY_TYPES),
  summary: z
    .string()
    .trim()
    .min(2, "Activity summary must be at least 2 characters.")
    .max(180, "Activity summary is too long."),
  dueDate: z
    .string()
    .trim()
    .regex(dateYmdRegex, "Please select a valid due date."),
  dueTime: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || timeHmRegex.test(val),
      "Please enter a valid due time (HH:MM)."
    )
    .optional()
    .default(""),
  assignedToId: z.string().trim().optional(),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const updateActivitySchema = z.object({
  activityType: z.enum(CRM_ACTIVITY_TYPES).optional(),
  summary: z
    .string()
    .trim()
    .min(2, "Activity summary must be at least 2 characters.")
    .max(180)
    .optional(),
  dueDate: z
    .string()
    .trim()
    .regex(dateYmdRegex, "Please select a valid due date.")
    .optional(),
  dueTime: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || timeHmRegex.test(val),
      "Please enter a valid due time (HH:MM)."
    )
    .optional(),
  assignedToId: z.string().trim().optional(),
  notes: z.string().trim().max(2000).optional(),
  status: z.enum(CRM_ACTIVITY_STATUSES).optional(),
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
export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type UpdateActivityInput = z.infer<typeof updateActivitySchema>;
