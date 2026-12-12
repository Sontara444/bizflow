import { z } from "zod";
import { SHIFT_STATUSES } from "@/modules/planning/planning.types";

const objectIdPattern = /^[a-f\d]{24}$/i;

export const createShiftSchema = z.object({
  employeeId: z
    .string()
    .regex(objectIdPattern, "Select a valid employee")
    .nullable()
    .optional(),
  projectId: z
    .string()
    .regex(objectIdPattern, "Select a valid project")
    .nullable()
    .optional(),
  roleTitle: z
    .string()
    .trim()
    .min(2, "Role or shift title is required")
    .max(100),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
  allocatedHours: z.coerce
    .number()
    .finite()
    .min(0.5, "Minimum shift allocation is 0.5 hours")
    .max(240, "Maximum allocation per shift is 240 hours")
    .default(8),
  status: z.enum(SHIFT_STATUSES).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateShiftSchema = z.object({
  employeeId: z.string().regex(objectIdPattern).nullable().optional(),
  projectId: z.string().regex(objectIdPattern).nullable().optional(),
  roleTitle: z.string().trim().min(2).max(100).optional(),
  startDate: z.string().min(1).optional(),
  endDate: z.string().min(1).optional(),
  allocatedHours: z.coerce.number().finite().min(0.5).max(240).optional(),
  status: z.enum(SHIFT_STATUSES).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const publishDraftsSchema = z.object({
  action: z.literal("publish_all"),
});

export type CreateShiftInput = z.infer<typeof createShiftSchema>;
export type UpdateShiftInput = z.infer<typeof updateShiftSchema>;
