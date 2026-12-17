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

export interface CompanyDTO {
  id: string;
  companyCode: string;
  name: string;
  slug: string;
  ownerEmployeeId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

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
  companyId?: string | null;
  companyName?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceUser extends Omit<EmployeeDTO, "role"> {
  role: WorkspaceRole;
  isGuest?: boolean;
}

export const LEAVE_TYPES = ["vacation", "sick", "personal", "remote"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  vacation: "Annual Vacation",
  sick: "Sick Leave",
  personal: "Personal Time",
  remote: "Remote Work",
};

export const LEAVE_STATUSES = ["pending", "approved", "rejected"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  pending: "Pending Review",
  approved: "Approved",
  rejected: "Rejected",
};

export interface LeaveRequestDTO {
  id: string;
  leaveNumber: string;
  employeeId: string;
  employeeName: string;
  department: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  daysCount: number;
  reason: string;
  status: LeaveStatus;
  reviewedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
}
