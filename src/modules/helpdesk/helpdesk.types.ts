export const TICKET_STAGES = [
  "new",
  "in_progress",
  "waiting",
  "resolved",
] as const;

export type TicketStage = (typeof TICKET_STAGES)[number];

export const TICKET_STAGE_LABELS: Record<TicketStage, string> = {
  new: "New",
  in_progress: "In Progress",
  waiting: "Waiting on Customer",
  resolved: "Resolved",
};

export const TICKET_PRIORITIES = [
  "low",
  "medium",
  "high",
  "urgent",
] as const;

export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const TICKET_CATEGORIES = [
  "General",
  "Billing",
  "Technical",
  "Shipping",
  "Returns",
] as const;

export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export interface TicketCommentDTO {
  id: string;
  text: string;
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface SupportTicketDTO {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  stage: TicketStage;
  priority: TicketPriority;
  category: TicketCategory;
  customerId: string | null;
  customerName: string;
  customerCompany: string;
  salesOrderId: string | null;
  salesOrderNumber: string | null;
  assigneeId: string | null;
  assigneeName: string;
  slaDueAt: string;
  isSlaOverdue: boolean;
  resolvedAt: string | null;
  comments: TicketCommentDTO[];
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}
