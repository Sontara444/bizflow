import { z } from "zod";
import {
  CRM_ACTIVITY_STATUSES,
  CRM_ACTIVITY_TYPES,
  CUSTOMER_TYPES,
  LEAD_STAGES,
} from "@/modules/crm/crm.types";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[+]?[0-9()\s.-]{6,30}$/;
const websitePattern =
  /^(https?:\/\/)?[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(:\d+)?(\/[^\s]*)?$/;

const optionalEmailSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || emailPattern.test(val),
    "Please enter a valid email address."
  );

const optionalPhoneSchema = z
  .string()
  .trim()
  .max(30, "Phone number is too long.")
  .refine(
    (val) => val === "" || phonePattern.test(val),
    "Please enter a valid phone number (6-30 digits)."
  );

const optionalWebsiteSchema = z
  .string()
  .trim()
  .max(240, "Website URL is too long.")
  .refine(
    (val) => val === "" || websitePattern.test(val),
    "Please enter a valid website URL (e.g. https://company.com)."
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
  customerId: z.string().trim().nullable().optional(),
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
  customerId: z.string().trim().nullable().optional(),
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
  customerType: z.enum(CUSTOMER_TYPES).optional().default("company"),
  name: z
    .string()
    .trim()
    .min(2, "Customer name must be at least 2 characters.")
    .max(120, "Customer name is too long."),
  companyName: z.string().trim().max(140).optional().default(""),
  contactPerson: z.string().trim().max(120).optional().default(""),
  email: optionalEmailSchema.optional().default(""),
  phone: optionalPhoneSchema.optional().default(""),
  mobile: optionalPhoneSchema.optional().default(""),
  website: optionalWebsiteSchema.optional().default(""),
  street: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().max(100).optional().default(""),
  state: z.string().trim().max(100).optional().default(""),
  country: z.string().trim().max(100).optional().default(""),
  zipCode: z.string().trim().max(30).optional().default(""),
  address: z.string().trim().max(400).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const updateCustomerSchema = z.object({
  customerType: z.enum(CUSTOMER_TYPES).optional(),
  name: z
    .string()
    .trim()
    .min(2, "Customer name must be at least 2 characters.")
    .max(120)
    .optional(),
  companyName: z.string().trim().max(140).optional(),
  contactPerson: z.string().trim().max(120).optional(),
  email: optionalEmailSchema.optional(),
  phone: optionalPhoneSchema.optional(),
  mobile: optionalPhoneSchema.optional(),
  website: optionalWebsiteSchema.optional(),
  street: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  zipCode: z.string().trim().max(30).optional(),
  address: z.string().trim().max(400).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type UpdateActivityInput = z.infer<typeof updateActivitySchema>;
