import { z } from "zod";
import { TIMESHEET_STATUSES } from "@/modules/timesheets/timesheet.types";

const objectIdPattern = /^[a-f\d]{24}$/i;

export const createTimesheetSchema = z.object({
  employeeId: z
    .string()
    .regex(objectIdPattern, "Select a valid employee")
    .optional(),
  projectId: z.string().regex(objectIdPattern, "Select a valid project"),
  taskId: z
    .string()
    .regex(objectIdPattern, "Select a valid task")
    .nullable()
    .optional(),
  workDate: z.string().min(1, "Work date is required"),
  hours: z.coerce
    .number()
    .finite()
    .min(0.25, "Minimum duration is 0.25 hours")
    .max(24, "Maximum duration per entry is 24 hours"),
  billable: z.boolean().default(true),
  hourlyRateCents: z.coerce
    .number()
    .int()
    .min(0, "Hourly rate cannot be negative")
    .max(50_000_000)
    .default(7500),
  description: z.string().trim().min(2, "Describe the work performed").max(500),
  status: z.enum(TIMESHEET_STATUSES).optional(),
});

export const updateTimesheetSchema = z.object({
  projectId: z.string().regex(objectIdPattern).optional(),
  taskId: z.string().regex(objectIdPattern).nullable().optional(),
  workDate: z.string().min(1).optional(),
  hours: z.coerce.number().finite().min(0.25).max(24).optional(),
  billable: z.boolean().optional(),
  hourlyRateCents: z.coerce.number().int().min(0).max(50_000_000).optional(),
  description: z.string().trim().min(2).max(500).optional(),
  status: z.enum(TIMESHEET_STATUSES).optional(),
});

export type CreateTimesheetInput = z.infer<typeof createTimesheetSchema>;
export type UpdateTimesheetInput = z.infer<typeof updateTimesheetSchema>;
