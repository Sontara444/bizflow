import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  EmployeeModel,
  type EmployeeDocument,
} from "@/modules/employees/employee.model";
import type {
  CreateEmployeeInput,
  SetupAdminInput,
  UpdateEmployeeInput,
} from "@/modules/employees/employee.schema";
import type {
  EmployeeDTO,
  EmployeeRole,
} from "@/modules/employees/employee.types";

export { ServiceError };

function toEmployeeDTO(doc: EmployeeDocument): EmployeeDTO {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    role: doc.role,
    department: doc.department,
    jobTitle: doc.jobTitle,
    phone: doc.phone ?? "",
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/**
 * Checks whether at least one employee exists in the database.
 */
export async function hasAnyEmployees(): Promise<boolean> {
  await connectToDatabase();
  const existing = await EmployeeModel.exists({});
  return Boolean(existing);
}

/**
 * Creates the very first Admin employee when the workspace is uninitialized.
 */
export async function setupInitialAdmin(
  input: SetupAdminInput
): Promise<EmployeeDTO> {
  await connectToDatabase();

  const existingCount = await EmployeeModel.countDocuments();
  if (existingCount > 0) {
    throw new ServiceError(
      "Workspace is already initialized. Please sign in with your account.",
      409
    );
  }

  const created = await EmployeeModel.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash: hashPassword(input.password),
    role: "admin",
    department: input.department,
    jobTitle: input.jobTitle,
    phone: "",
    isActive: true,
  });

  return toEmployeeDTO(created);
}

/**
 * Authenticates an employee by email and password. Rejects inactive accounts.
 */
export async function authenticateEmployee(
  email: string,
  password: string
): Promise<EmployeeDTO> {
  await connectToDatabase();

  const employee = await EmployeeModel.findOne({
    email: email.toLowerCase().trim(),
  }).select("+passwordHash");

  if (!employee || !verifyPassword(password, employee.passwordHash)) {
    throw new ServiceError("Invalid email or password.", 401);
  }

  if (!employee.isActive) {
    throw new ServiceError(
      "This employee account is inactive. Contact an administrator.",
      403
    );
  }

  return toEmployeeDTO(employee);
}

/**
 * Lists employees with optional search and role filtering.
 */
export async function listEmployees(filters?: {
  search?: string;
  role?: EmployeeRole | "all";
}): Promise<EmployeeDTO[]> {
  await connectToDatabase();

  const query: Record<string, unknown> = {};

  if (filters?.role && filters.role !== "all") {
    query.role = filters.role;
  }

  if (filters?.search?.trim()) {
    const escaped = filters.search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    query.$or = [
      { name: regex },
      { email: regex },
      { department: regex },
      { jobTitle: regex },
    ];
  }

  const employees = await EmployeeModel.find(query).sort({ createdAt: -1 });
  return employees.map(toEmployeeDTO);
}

/**
 * Fetches a single employee by ID, returning null if invalid or not found.
 */
export async function getEmployeeById(
  id: string
): Promise<EmployeeDTO | null> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return null;
  }

  await connectToDatabase();
  const employee = await EmployeeModel.findById(id);
  return employee ? toEmployeeDTO(employee) : null;
}

/**
 * Creates a new employee account (Admin operation).
 */
export async function createEmployee(
  input: CreateEmployeeInput
): Promise<EmployeeDTO> {
  await connectToDatabase();

  const normalizedEmail = input.email.toLowerCase().trim();
  const existing = await EmployeeModel.exists({ email: normalizedEmail });

  if (existing) {
    throw new ServiceError(
      `An employee with email "${normalizedEmail}" already exists.`,
      409
    );
  }

  const created = await EmployeeModel.create({
    name: input.name,
    email: normalizedEmail,
    passwordHash: hashPassword(input.password),
    role: input.role,
    department: input.department,
    jobTitle: input.jobTitle,
    phone: input.phone ?? "",
    isActive: input.isActive ?? true,
  });

  return toEmployeeDTO(created);
}

/**
 * Updates an employee's profile, role, active state, or password.
 * Prevents demoting or deactivating the last active admin.
 */
export async function updateEmployee(
  id: string,
  input: UpdateEmployeeInput
): Promise<EmployeeDTO> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid employee ID.", 400);
  }

  await connectToDatabase();

  const employee = await EmployeeModel.findById(id);
  if (!employee) {
    throw new ServiceError("Employee not found.", 404);
  }

  const nextRole = input.role ?? employee.role;
  const nextIsActive = input.isActive ?? employee.isActive;

  // Guardrail: never remove or deactivate the last active admin in the ERP.
  if (
    employee.role === "admin" &&
    employee.isActive &&
    (nextRole !== "admin" || !nextIsActive)
  ) {
    const otherActiveAdmins = await EmployeeModel.countDocuments({
      _id: { $ne: employee._id },
      role: "admin",
      isActive: true,
    });

    if (otherActiveAdmins === 0) {
      throw new ServiceError(
        "Cannot demote or deactivate the last active administrator.",
        400
      );
    }
  }

  if (input.name !== undefined) employee.name = input.name;
  if (input.role !== undefined) employee.role = input.role;
  if (input.department !== undefined) employee.department = input.department;
  if (input.jobTitle !== undefined) employee.jobTitle = input.jobTitle;
  if (input.phone !== undefined) employee.phone = input.phone;
  if (input.isActive !== undefined) employee.isActive = input.isActive;
  if (input.password) {
    employee.passwordHash = hashPassword(input.password);
  }

  await employee.save();
  return toEmployeeDTO(employee);
}
