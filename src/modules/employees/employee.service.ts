import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/password";
import { CustomerModel } from "@/modules/crm/customer.model";
import { LeadModel } from "@/modules/crm/lead.model";
import {
  CompanyModel,
  type CompanyDocument,
} from "@/modules/employees/company.model";
import {
  EmployeeModel,
  type EmployeeDocument,
} from "@/modules/employees/employee.model";
import type {
  CreateEmployeeInput,
  RegisterInput,
  SetupAdminInput,
  UpdateEmployeeInput,
} from "@/modules/employees/employee.schema";
import type {
  CompanyDTO,
  EmployeeDTO,
  EmployeeRole,
} from "@/modules/employees/employee.types";
import { StockMovementModel } from "@/modules/inventory/stock-movement.model";
import { InvoiceModel } from "@/modules/invoices/invoice.model";
import { PaymentModel } from "@/modules/invoices/payment.model";
import { SalesOrderModel } from "@/modules/sales/sales-order.model";

export { ServiceError };

function toCompanyDTO(doc: CompanyDocument): CompanyDTO {
  return {
    id: doc._id.toString(),
    companyCode: doc.companyCode,
    name: doc.name,
    slug: doc.slug,
    ownerEmployeeId: doc.ownerEmployeeId ? doc.ownerEmployeeId.toString() : null,
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function toEmployeeDTO(doc: EmployeeDocument): EmployeeDTO {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    role: doc.role,
    department: doc.department,
    jobTitle: doc.jobTitle,
    phone: doc.phone ?? "",
    companyId: doc.companyId ? doc.companyId.toString() : null,
    companyName: doc.companyName ?? "",
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function slugifyCompanyName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return cleaned || "company";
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
 * Registers a new user and onboards their company workspace with an individual Admin account.
 */
export async function registerAccount(
  input: RegisterInput
): Promise<{ user: EmployeeDTO; company: CompanyDTO }> {
  await connectToDatabase();

  const normalizedEmail = input.email.toLowerCase().trim();
  const existingUser = await EmployeeModel.exists({ email: normalizedEmail });
  if (existingUser) {
    throw new ServiceError(
      `An account with email "${normalizedEmail}" already exists.`,
      409
    );
  }

  const seq = await getNextSequence("company");
  const companyCode = formatDocumentNumber("CMP", seq);
  const baseSlug = slugifyCompanyName(input.companyName);
  const slugTaken = await CompanyModel.exists({ slug: baseSlug });
  const slug = slugTaken ? `${baseSlug}-${seq}` : baseSlug;

  const company = await CompanyModel.create({
    companyCode,
    name: input.companyName.trim(),
    slug,
    ownerEmployeeId: null,
    isActive: true,
  });

  try {
    const employee = await EmployeeModel.create({
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash: hashPassword(input.password),
      role: "admin",
      department: "Management",
      jobTitle: "Administrator",
      phone: "",
      companyId: company._id,
      companyName: company.name,
      isActive: true,
    });

    company.ownerEmployeeId = employee._id;
    await company.save();

    return {
      user: toEmployeeDTO(employee),
      company: toCompanyDTO(company),
    };
  } catch (error) {
    await company.deleteOne();
    throw error;
  }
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

/**
 * Deletes an employee only if they are not the acting admin, not the last active admin,
 * and not referenced by historical ERP transactions.
 */
export async function deleteEmployee(
  id: string,
  actorEmployeeId: string
): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid employee ID.", 400);
  }

  if (id === actorEmployeeId) {
    throw new ServiceError("You cannot delete your own active account.", 400);
  }

  await connectToDatabase();

  const employee = await EmployeeModel.findById(id);
  if (!employee) {
    throw new ServiceError("Employee not found.", 404);
  }

  if (employee.role === "admin" && employee.isActive) {
    const otherActiveAdmins = await EmployeeModel.countDocuments({
      _id: { $ne: employee._id },
      role: "admin",
      isActive: true,
    });
    if (otherActiveAdmins === 0) {
      throw new ServiceError(
        "Cannot delete the last active administrator.",
        400
      );
    }
  }

  const empId = employee._id;
  const [hasLead, hasCustomer, hasOrder, hasInvoice, hasPayment, hasMovement] =
    await Promise.all([
      LeadModel.exists({
        $or: [{ assignedTo: empId }, { "notes.author": empId }],
      }),
      CustomerModel.exists({ createdBy: empId }),
      SalesOrderModel.exists({ salespersonId: empId }),
      InvoiceModel.exists({ createdBy: empId }),
      PaymentModel.exists({ recordedBy: empId }),
      StockMovementModel.exists({ performedBy: empId }),
    ]);

  if (
    hasLead ||
    hasCustomer ||
    hasOrder ||
    hasInvoice ||
    hasPayment ||
    hasMovement
  ) {
    throw new ServiceError(
      "Cannot delete this employee because they are linked to existing CRM, Sales, Inventory, or Invoice records. Deactivate their account instead.",
      409
    );
  }

  await employee.deleteOne();
}
