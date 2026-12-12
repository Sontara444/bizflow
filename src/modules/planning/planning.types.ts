export const SHIFT_STATUSES = [
  "draft",
  "published",
  "completed",
  "cancelled",
] as const;
export type ShiftStatus = (typeof SHIFT_STATUSES)[number];

export const SHIFT_STATUS_LABELS: Record<ShiftStatus, string> = {
  draft: "Draft",
  published: "Published",
  completed: "Completed",
  cancelled: "Cancelled",
};

export interface PlanningShiftDTO {
  id: string;
  shiftCode: string;
  employeeId: string | null;
  employeeName: string;
  employeeDepartment: string;
  projectId: string | null;
  projectCode: string | null;
  projectName: string | null;
  roleTitle: string;
  startDate: string;
  endDate: string;
  allocatedHours: number;
  status: ShiftStatus;
  notes: string;
  hasLeaveConflict: boolean;
  leaveConflictCode: string | null;
  createdAt: string;
  updatedAt: string;
}
