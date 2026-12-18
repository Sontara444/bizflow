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

export const LEAD_SORT_OPTIONS = [
  "newest",
  "oldest",
  "revenue_desc",
  "revenue_asc",
  "closing_asc",
  "closing_desc",
  "probability_desc",
] as const;

export type LeadSortOption = (typeof LEAD_SORT_OPTIONS)[number];

export const LEAD_SORT_LABELS: Record<LeadSortOption, string> = {
  newest: "Newest First",
  oldest: "Oldest First",
  revenue_desc: "Expected Revenue: High to Low",
  revenue_asc: "Expected Revenue: Low to High",
  closing_asc: "Closing Date: Earliest First",
  closing_desc: "Closing Date: Latest First",
  probability_desc: "Probability: High to Low",
};

export const LEAD_GROUP_BY_OPTIONS = ["stage", "owner", "customer"] as const;
export type LeadGroupBy = (typeof LEAD_GROUP_BY_OPTIONS)[number];

export const CRM_ACTIVITY_FILTER_OPTIONS = [
  "upcoming",
  "overdue",
  "completed",
  "no_activity",
] as const;

export type CrmActivityFilter = (typeof CRM_ACTIVITY_FILTER_OPTIONS)[number];

export const CRM_ACTIVITY_FILTER_LABELS: Record<CrmActivityFilter, string> = {
  upcoming: "Upcoming",
  overdue: "Overdue",
  completed: "Completed",
  no_activity: "No Activity",
};

export interface LeadActivitySummary {
  totalCount: number;
  upcomingCount: number;
  overdueCount: number;
  completedCount: number;
  nextDueDate: string | null;
}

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

export const CUSTOMER_TYPES = ["company", "individual"] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  company: "Company",
  individual: "Individual",
};

export interface CustomerDTO {
  id: string;
  customerType: CustomerType;
  name: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  mobile: string;
  website: string;
  street: string;
  city: string;
  state: string;
  country: string;
  zipCode: string;
  address: string;
  notes: string;
  opportunitiesCount: number;
  totalOpportunityValueCents: number;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface LinkedCustomerSummary {
  id: string;
  customerType: CustomerType;
  name: string;
  companyName: string;
  email: string;
  phone: string;
}

export interface LinkedSalesOrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  totalCents: number;
  expectedAmountCents: number;
  createdAt: string;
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
  linkedCustomer?: LinkedCustomerSummary | null;
  linkedSalesOrder?: LinkedSalesOrderSummary | null;
  activitySummary?: LeadActivitySummary;
  notes: LeadNoteDTO[];
  createdAt: string;
  updatedAt: string;
}
