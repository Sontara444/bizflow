import { z } from "zod";
import {
  CRM_ACTIVITY_FILTER_OPTIONS,
  CRM_ACTIVITY_STATUSES,
  CRM_ACTIVITY_TYPES,
  CUSTOMER_TYPES,
  LEAD_PRIORITIES,
  LEAD_SORT_OPTIONS,
  LEAD_STAGES,
  type CrmActivityFilter,
  type LeadPriority,
  type LeadSortOption,
  type LeadStage,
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

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

function isValidCalendarYmd(ymd: string): boolean {
  if (!dateYmdRegex.test(ymd)) return false;
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function parsePriorityToken(token: string): LeadPriority | null {
  const clean = token.trim().toLowerCase();
  if (clean === "0" || clean === "low") return 0;
  if (clean === "1" || clean === "normal" || clean === "medium") return 1;
  if (clean === "2" || clean === "high") return 2;
  if (clean === "3" || clean === "urgent") return 3;
  const n = Number(clean);
  if (Number.isInteger(n) && (LEAD_PRIORITIES as readonly number[]).includes(n)) {
    return n as LeadPriority;
  }
  return null;
}

export interface ParsedLeadListQuery {
  search?: string;
  stages?: LeadStage[];
  priorities?: LeadPriority[];
  assignedToId?: string;
  customerId?: string; // ObjectId string or "unlinked"
  closingFrom?: string;
  closingTo?: string;
  minRevenueCents?: number;
  maxRevenueCents?: number;
  minProbability?: number;
  maxProbability?: number;
  activityStatus?: CrmActivityFilter;
  sortBy: LeadSortOption;
}

export function parseLeadListQueryParams(
  searchParams: URLSearchParams
): ParsedLeadListQuery {
  const errors: string[] = [];

  const rawSearch = searchParams.get("search")?.trim() ?? "";
  if (rawSearch.length > 120) {
    errors.push("Search query must be 120 characters or fewer.");
  }

  let stages: LeadStage[] | undefined;
  const rawStage = searchParams.get("stage")?.trim();
  if (rawStage && rawStage !== "all") {
    const tokens = rawStage
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const valid = tokens.every((t) =>
      (LEAD_STAGES as readonly string[]).includes(t)
    );
    if (!valid || tokens.length === 0) {
      errors.push("Invalid stage filter value.");
    } else {
      stages = Array.from(new Set(tokens)) as LeadStage[];
    }
  }

  let priorities: LeadPriority[] | undefined;
  const rawPriority = searchParams.get("priority")?.trim();
  if (rawPriority && rawPriority !== "all") {
    const tokens = rawPriority
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const parsed = tokens.map(parsePriorityToken);
    if (parsed.length === 0 || parsed.some((p) => p === null)) {
      errors.push("Invalid priority filter value.");
    } else {
      priorities = Array.from(new Set(parsed as LeadPriority[]));
    }
  }

  const rawAssignedTo =
    (
      searchParams.get("assignedToId") ??
      searchParams.get("salespersonId") ??
      searchParams.get("salesperson")
    )?.trim() ?? "";
  let assignedToId: string | undefined;
  if (rawAssignedTo && rawAssignedTo !== "all") {
    if (!objectIdRegex.test(rawAssignedTo)) {
      errors.push("Invalid salesperson ID.");
    } else {
      assignedToId = rawAssignedTo;
    }
  }

  const rawCustomer =
    (searchParams.get("customerId") ?? searchParams.get("customer"))?.trim() ??
    "";
  let customerId: string | undefined;
  if (rawCustomer && rawCustomer !== "all") {
    if (rawCustomer !== "unlinked" && !objectIdRegex.test(rawCustomer)) {
      errors.push("Invalid customer ID.");
    } else {
      customerId = rawCustomer;
    }
  }

  const closingFrom = searchParams.get("closingFrom")?.trim() ?? "";
  if (closingFrom && !isValidCalendarYmd(closingFrom)) {
    errors.push("Invalid closingFrom date (expected YYYY-MM-DD).");
  }

  const closingTo = searchParams.get("closingTo")?.trim() ?? "";
  if (closingTo && !isValidCalendarYmd(closingTo)) {
    errors.push("Invalid closingTo date (expected YYYY-MM-DD).");
  }

  if (
    closingFrom &&
    closingTo &&
    isValidCalendarYmd(closingFrom) &&
    isValidCalendarYmd(closingTo) &&
    closingFrom > closingTo
  ) {
    errors.push("Closing From date cannot be later than Closing To date.");
  }

  let minRevenueCents: number | undefined;
  const rawMinRev = searchParams.get("minRevenueCents")?.trim();
  if (rawMinRev !== undefined && rawMinRev !== "") {
    const val = Number(rawMinRev);
    if (!Number.isFinite(val) || !Number.isInteger(val) || val < 0) {
      errors.push("minRevenueCents must be a non-negative integer.");
    } else {
      minRevenueCents = val;
    }
  }

  let maxRevenueCents: number | undefined;
  const rawMaxRev = searchParams.get("maxRevenueCents")?.trim();
  if (rawMaxRev !== undefined && rawMaxRev !== "") {
    const val = Number(rawMaxRev);
    if (!Number.isFinite(val) || !Number.isInteger(val) || val < 0) {
      errors.push("maxRevenueCents must be a non-negative integer.");
    } else {
      maxRevenueCents = val;
    }
  }

  if (
    minRevenueCents !== undefined &&
    maxRevenueCents !== undefined &&
    minRevenueCents > maxRevenueCents
  ) {
    errors.push("Minimum expected revenue cannot exceed maximum revenue.");
  }

  let minProbability: number | undefined;
  const rawMinProb = searchParams.get("minProbability")?.trim();
  if (rawMinProb !== undefined && rawMinProb !== "") {
    const val = Number(rawMinProb);
    if (!Number.isFinite(val) || val < 0 || val > 100) {
      errors.push("minProbability must be between 0 and 100.");
    } else {
      minProbability = val;
    }
  }

  let maxProbability: number | undefined;
  const rawMaxProb = searchParams.get("maxProbability")?.trim();
  if (rawMaxProb !== undefined && rawMaxProb !== "") {
    const val = Number(rawMaxProb);
    if (!Number.isFinite(val) || val < 0 || val > 100) {
      errors.push("maxProbability must be between 0 and 100.");
    } else {
      maxProbability = val;
    }
  }

  if (
    minProbability !== undefined &&
    maxProbability !== undefined &&
    minProbability > maxProbability
  ) {
    errors.push("Minimum probability cannot exceed maximum probability.");
  }

  let activityStatus: CrmActivityFilter | undefined;
  const rawActivity = searchParams.get("activityStatus")?.trim();
  if (rawActivity && rawActivity !== "all") {
    if (
      !(CRM_ACTIVITY_FILTER_OPTIONS as readonly string[]).includes(rawActivity)
    ) {
      errors.push("Invalid activityStatus filter value.");
    } else {
      activityStatus = rawActivity as CrmActivityFilter;
    }
  }

  let sortBy: LeadSortOption = "newest";
  const rawSort = searchParams.get("sortBy")?.trim();
  if (rawSort) {
    if (!(LEAD_SORT_OPTIONS as readonly string[]).includes(rawSort)) {
      errors.push("Invalid sortBy option.");
    } else {
      sortBy = rawSort as LeadSortOption;
    }
  }

  if (errors.length > 0) {
    throw new z.ZodError(
      errors.map((message) => ({
        code: z.ZodIssueCode.custom,
        message,
        path: [],
      }))
    );
  }

  return {
    search: rawSearch || undefined,
    stages,
    priorities,
    assignedToId,
    customerId,
    closingFrom: closingFrom || undefined,
    closingTo: closingTo || undefined,
    minRevenueCents,
    maxRevenueCents,
    minProbability,
    maxProbability,
    activityStatus,
    sortBy,
  };
}
