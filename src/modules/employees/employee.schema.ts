import { z } from "zod";
import { EMPLOYEE_ROLES } from "@/modules/employees/employee.types";

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid work email."),
  password: z.string().min(1, "Password is required."),
});

export const setupAdminSchema = z.object({
  name: z.string().trim().min(2, "Full name must be at least 2 characters."),
  email: z.string().trim().email("Please enter a valid work email."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password is too long."),
  department: z
    .string()
    .trim()
    .min(2, "Department is required.")
    .default("Management"),
  jobTitle: z
    .string()
    .trim()
    .min(2, "Job title is required.")
    .default("System Administrator"),
});

export const createEmployeeSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  email: z.string().trim().email("Please enter a valid work email."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password is too long."),
  role: z.enum(EMPLOYEE_ROLES),
  department: z.string().trim().min(2, "Department is required."),
  jobTitle: z.string().trim().min(2, "Job title is required."),
  phone: z.string().trim().max(30).optional().default(""),
  isActive: z.boolean().optional().default(true),
});

export const updateEmployeeSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").optional(),
  role: z.enum(EMPLOYEE_ROLES).optional(),
  department: z.string().trim().min(2, "Department is required.").optional(),
  jobTitle: z.string().trim().min(2, "Job title is required.").optional(),
  phone: z.string().trim().max(30).optional(),
  isActive: z.boolean().optional(),
  password: z
    .string()
    .min(8, "New password must be at least 8 characters long.")
    .max(128, "Password is too long.")
    .optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SetupAdminInput = z.infer<typeof setupAdminSchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
