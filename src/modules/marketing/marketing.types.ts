export const AUDIENCE_SEGMENTS = [
  "all_contacts",
  "customers",
  "leads",
  "qualified_leads",
  "subscribers",
] as const;
export type AudienceSegment = (typeof AUDIENCE_SEGMENTS)[number];

export const AUDIENCE_SEGMENT_LABELS: Record<AudienceSegment, string> = {
  all_contacts: "All CRM Contacts (Customers & Leads)",
  customers: "CRM Customers",
  leads: "All CRM Leads",
  qualified_leads: "Qualified & Proposal Leads",
  subscribers: "Active Subscription Customers",
};

export const CAMPAIGN_STATUSES = ["draft", "scheduled", "sent"] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  sent: "Sent",
};

export interface AudienceRecipientDTO {
  name: string;
  email: string;
  source: "customer" | "lead" | "subscriber";
  companyName: string;
}

export interface CampaignMetricsDTO {
  sentCount: number;
  deliveredCount: number;
  openedCount: number;
  clickedCount: number;
  openRatePercent: number;
  clickRatePercent: number;
}

export interface MarketingCampaignDTO {
  id: string;
  campaignCode: string;
  name: string;
  subject: string;
  previewText: string;
  bodyText: string;
  ctaLabel: string;
  ctaUrl: string;
  audienceSegment: AudienceSegment;
  status: CampaignStatus;
  scheduledFor: string | null;
  sentAt: string | null;
  estimatedAudienceCount: number;
  recipients: AudienceRecipientDTO[];
  metrics: CampaignMetricsDTO;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}
