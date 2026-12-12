export const TIMESHEET_STATUSES = ["draft", "submitted", "approved"] as const;
export type TimesheetStatus = (typeof TIMESHEET_STATUSES)[number];

export const TIMESHEET_STATUS_LABELS: Record<TimesheetStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  approved: "Approved",
};

export interface TimesheetEntryDTO {
  id: string;
  entryCode: string;
  employeeId: string;
  employeeName: string;
  employeeDepartment: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  taskId: string | null;
  taskCode: string | null;
  taskTitle: string | null;
  workDate: string;
  hours: number;
  billable: boolean;
  hourlyRateCents: number;
  billableAmountCents: number;
  description: string;
  status: TimesheetStatus;
  createdAt: string;
  updatedAt: string;
}
