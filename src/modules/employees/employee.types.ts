export const EMPLOYEE_ROLES = [
  "admin",
  "sales",
  "warehouse",
  "accountant",
] as const;

export type EmployeeRole = (typeof EMPLOYEE_ROLES)[number];
export type WorkspaceRole = EmployeeRole | "guest";

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  admin: "Admin",
  sales: "Sales",
  warehouse: "Warehouse",
  accountant: "Accountant",
  guest: "Guest",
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

export interface WorkspaceUser extends Omit<EmployeeDTO, "role"> {
  role: WorkspaceRole;
  isGuest?: boolean;
}
