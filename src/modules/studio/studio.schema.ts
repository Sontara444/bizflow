import { z } from "zod";
import {
  AUTOMATION_ACTIONS,
  AUTOMATION_TRIGGERS,
  STUDIO_FIELD_TYPES,
  STUDIO_MODULES,
} from "@/modules/studio/studio.types";

export const createStudioFieldSchema = z.object({
  kind: z.literal("field"),
  targetModule: z.enum(STUDIO_MODULES),
  label: z.string().trim().min(2, "Field label is required").max(80),
  fieldKey: z.string().trim().max(50).optional(),
  fieldType: z.enum(STUDIO_FIELD_TYPES).default("text"),
  selectOptions: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  required: z.boolean().default(false),
  showInTable: z.boolean().default(true),
});

export const createStudioAutomationSchema = z.object({
  kind: z.literal("automation"),
  name: z.string().trim().min(2, "Automation rule name is required").max(120),
  targetModule: z.enum(STUDIO_MODULES),
  triggerEvent: z.enum(AUTOMATION_TRIGGERS),
  actionType: z.enum(AUTOMATION_ACTIONS).default("post_to_discuss"),
});

export const updateStudioItemSchema = z.object({
  kind: z.enum(["field", "automation"]),
  action: z.enum(["toggle", "run_now"]).optional(),
  showInTable: z.boolean().optional(),
  required: z.boolean().optional(),
  isActive: z.boolean().optional(),
  label: z.string().trim().min(2).max(80).optional(),
});

export type CreateStudioFieldInput = z.infer<typeof createStudioFieldSchema>;
export type CreateStudioAutomationInput = z.infer<
  typeof createStudioAutomationSchema
>;
export type UpdateStudioItemInput = z.infer<typeof updateStudioItemSchema>;
