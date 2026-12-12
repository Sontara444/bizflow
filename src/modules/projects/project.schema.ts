import { z } from "zod";
import {
  PROJECT_STATUSES,
  TASK_PRIORITIES,
  TASK_STAGES,
} from "@/modules/projects/project.types";

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name is required.").max(140),
  description: z.string().trim().max(2000).optional().default(""),
  status: z.enum(PROJECT_STATUSES).optional().default("active"),
  customerId: z.string().trim().optional().nullable(),
  managerId: z.string().trim().optional(),
  startDate: z.string().trim().optional().nullable(),
  targetDate: z.string().trim().optional().nullable(),
  budgetCents: z.coerce.number().int().min(0).optional().default(0),
});

export const updateProjectSchema = createProjectSchema.partial();

export const createTaskSchema = z.object({
  projectId: z.string().trim().min(1, "Select a project."),
  title: z.string().trim().min(2, "Task title is required.").max(180),
  description: z.string().trim().max(2000).optional().default(""),
  stage: z.enum(TASK_STAGES).optional().default("todo"),
  priority: z.enum(TASK_PRIORITIES).optional().default("medium"),
  assigneeId: z.string().trim().optional().nullable(),
  dueDate: z.string().trim().optional().nullable(),
  estimatedHours: z.coerce.number().min(0).max(2000).optional().default(4),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(2000).optional(),
  stage: z.enum(TASK_STAGES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assigneeId: z.string().trim().optional().nullable(),
  dueDate: z.string().trim().optional().nullable(),
  estimatedHours: z.coerce.number().min(0).max(2000).optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
