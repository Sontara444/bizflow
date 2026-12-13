export const AI_FOCUS_DOMAINS = [
  "executive",
  "finance",
  "inventory",
  "crm_sales",
  "services",
  "hr",
] as const;
export type AiFocusDomain = (typeof AI_FOCUS_DOMAINS)[number];

export interface AiCitationLink {
  label: string;
  href: string;
}

export interface AiOperationalInsight {
  id: string;
  severity: "info" | "warning" | "critical";
  domain: AiFocusDomain;
  title: string;
  detail: string;
  href: string;
  ctaLabel: string;
}

export interface ErpLiveSnapshot {
  generatedAt: string;
  collectedRevenueCents: number;
  outstandingReceivablesCents: number;
  overdueInvoicesCount: number;
  unpaidBillsCents: number;
  unpaidBillsCount: number;
  openPipelineValueCents: number;
  openDealsCount: number;
  activeCustomersCount: number;
  activeProductsCount: number;
  lowStockCount: number;
  lowStockSkus: Array<{
    sku: string;
    name: string;
    qtyAvailable: number;
    reorderLevel: number;
  }>;
  activeSubscriptionsCount: number;
  mrrCents: number;
  openTicketsCount: number;
  slaBreachedTicketsCount: number;
  activeProjectsCount: number;
  pendingLeavesCount: number;
  insights: AiOperationalInsight[];
}

export interface AiMessageDTO {
  role: "user" | "assistant";
  content: string;
  citedLinks: AiCitationLink[];
  createdAt: string;
}

export interface AiSessionDTO {
  id: string;
  sessionCode: string;
  title: string;
  domain: AiFocusDomain;
  engineMode: "live_query" | "gemini_api";
  messages: AiMessageDTO[];
  ownerName: string;
  createdAt: string;
  updatedAt: string;
}
