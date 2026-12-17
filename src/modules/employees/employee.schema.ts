import { z } from "zod";
import { EMPLOYEE_ROLES, LEAVE_TYPES } from "@/modules/employees/employee.types";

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

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(100, "Full name is too long."),
    companyName: z
      .string()
      .trim()
      .min(2, "Company name must be at least 2 characters.")
      .max(120, "Company name is too long."),
    email: z.string().trim().email("Please enter a valid work email."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long.")
      .max(128, "Password is too long."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type SetupAdminInput = z.infer<typeof setupAdminSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

export const createLeaveSchema = z.object({
  employeeId: z.string().trim().optional(),
  leaveType: z.enum(LEAVE_TYPES),
  startDate: z.string().trim().min(4, "Start date is required."),
  endDate: z.string().trim().min(4, "End date is required."),
  reason: z.string().trim().max(500).optional().default(""),
});

export const reviewLeaveSchema = z.object({
  action: z.enum(["approve", "reject"]),
});

export type CreateLeaveInput = z.infer<typeof createLeaveSchema>;
export type ReviewLeaveInput = z.infer<typeof reviewLeaveSchema>;
