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

export interface LeadNoteDTO {
  id: string;
  text: string;
  authorId: string;
  authorName: string;
  createdAt: string;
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
  priority: number;
  stage: LeadStage;
  assignedToId: string;
  assignedToName: string;
  convertedCustomerId: string | null;
  convertedCustomerName: string | null;
  notes: LeadNoteDTO[];
  createdAt: string;
  updatedAt: string;
}
