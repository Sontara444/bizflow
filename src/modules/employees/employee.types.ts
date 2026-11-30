export const EMPLOYEE_ROLES = [
  "admin",
  "sales",
  "warehouse",
  "accountant",
] as const;

export type EmployeeRole = (typeof EMPLOYEE_ROLES)[number];

export const ROLE_LABELS: Record<EmployeeRole, string> = {
  admin: "Admin",
  sales: "Sales",
  warehouse: "Warehouse",
  accountant: "Accountant",
};

/**
 * Safe public representation of an Employee returned to APIs and UI components.
 * Never includes passwordHash.
 */
export interface EmployeeDTO {
  id: string;
  name: string;
  email: string;
  role: EmployeeRole;
  department: string;
  jobTitle: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
