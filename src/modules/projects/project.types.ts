export const PROJECT_STATUSES = [
  "planned",
  "active",
  "on_hold",
  "completed",
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planned: "Planned",
  active: "Active",
  on_hold: "On Hold",
  completed: "Completed",
};

export const TASK_STAGES = [
  "todo",
  "in_progress",
  "review",
  "done",
] as const;

export type TaskStage = (typeof TASK_STAGES)[number];

export const TASK_STAGE_LABELS: Record<TaskStage, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  review: "In Review",
  done: "Done",
};

export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface ProjectDTO {
  id: string;
  projectCode: string;
  name: string;
  description: string;
  status: ProjectStatus;
  customerId: string | null;
  customerName: string;
  customerCompany: string;
  managerId: string;
  managerName: string;
  startDate: string | null;
  targetDate: string | null;
  budgetCents: number;
  totalTasks: number;
  completedTasks: number;
  progressPercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectTaskDTO {
  id: string;
  taskCode: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  title: string;
  description: string;
  stage: TaskStage;
  priority: TaskPriority;
  assigneeId: string | null;
  assigneeName: string;
  dueDate: string | null;
  estimatedHours: number;
  loggedHours: number;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}
