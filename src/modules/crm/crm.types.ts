export const LEAD_STAGES = [
  "new",
  "qualified",
  "proposal",
  "won",
  "lost",
] as const;

export type LeadStage = (typeof LEAD_STAGES)[number];

export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  won: "Won",
  lost: "Lost",
};

export const DEFAULT_STAGE_PROBABILITY: Record<LeadStage, number> = {
  new: 20,
  qualified: 40,
  proposal: 70,
  won: 100,
  lost: 0,
};

export const LEAD_PRIORITIES = [0, 1, 2, 3] as const;
export type LeadPriority = (typeof LEAD_PRIORITIES)[number];

export const LEAD_PRIORITY_LABELS: Record<LeadPriority, string> = {
  0: "Low",
  1: "Normal",
  2: "High",
  3: "Urgent",
};

/**
 * Calculates weighted expected value in integer cents:
 * Expected Value = Expected Revenue * Probability / 100
 */
export function calculateExpectedValueCents(
  estimatedValueCents: number,
  probability: number
): number {
  const safeRevenue = Math.max(0, estimatedValueCents);
  const safeProb = Math.min(100, Math.max(0, probability));
  return Math.round((safeRevenue * safeProb) / 100);
}

export const CRM_ACTIVITY_TYPES = [
  "todo",
  "call",
  "email",
  "meeting",
] as const;

export type CrmActivityType = (typeof CRM_ACTIVITY_TYPES)[number];

export const CRM_ACTIVITY_TYPE_LABELS: Record<CrmActivityType, string> = {
  todo: "To-do",
  call: "Call",
  email: "Email",
  meeting: "Meeting",
};

export const CRM_ACTIVITY_STATUSES = ["pending", "completed"] as const;
export type CrmActivityStatus = (typeof CRM_ACTIVITY_STATUSES)[number];

export interface CrmActivityDTO {
  id: string;
  leadId: string;
  activityType: CrmActivityType;
  summary: string;
  dueDate: string;
  dueTime: string;
  assignedToId: string;
  assignedToName: string;
  notes: string;
  status: CrmActivityStatus;
  completedAt: string | null;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadNoteDTO {
  id: string;
  text: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CustomerDTO {
  id: string;
  name: string;
  companyName: string;
  email: string;
  phone: string;
  address: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadDTO {
  id: string;
  title: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  companyName: string;
  estimatedValueCents: number;
  probability: number;
  expectedValueCents: number;
  expectedClosingDate: string | null;
  priority: number;
  stage: LeadStage;
  description: string;
  assignedToId: string;
  assignedToName: string;
  convertedCustomerId: string | null;
  convertedCustomerName: string | null;
  notes: LeadNoteDTO[];
  createdAt: string;
  updatedAt: string;
}
