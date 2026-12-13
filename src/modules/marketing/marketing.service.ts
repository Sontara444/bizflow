import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { CustomerModel } from "@/modules/crm/customer.model";
import { LeadModel } from "@/modules/crm/lead.model";
import {
  MarketingCampaignModel,
  type CampaignRecipientSubdocument,
} from "@/modules/marketing/marketing.model";
import type {
  CreateCampaignInput,
  UpdateCampaignInput,
} from "@/modules/marketing/marketing.schema";
import type {
  AudienceRecipientDTO,
  AudienceSegment,
  CampaignStatus,
  MarketingCampaignDTO,
} from "@/modules/marketing/marketing.types";
import { SubscriptionModel } from "@/modules/subscriptions/subscription.model";

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

interface AudienceDirectory {
  bySegment: Record<AudienceSegment, AudienceRecipientDTO[]>;
}

function parseOptionalDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) {
    throw new ServiceError("Invalid schedule date", 400);
  }
  return dt;
}

function dedupeRecipients(
  list: AudienceRecipientDTO[]
): AudienceRecipientDTO[] {
  const seen = new Map<string, AudienceRecipientDTO>();
  for (const item of list) {
    const cleanEmail = item.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) continue;
    if (!seen.has(cleanEmail)) {
      seen.set(cleanEmail, { ...item, email: cleanEmail });
    }
  }
  return Array.from(seen.values());
}

/**
 * Loads deduplicated real recipient lists segmented across CRM Customers,
 * CRM Leads, and active Subscriptions from MongoDB.
 */
export async function buildAudienceDirectory(): Promise<AudienceDirectory> {
  await connectToDatabase();

  const [customers, leads, activeSubs] = await Promise.all([
    CustomerModel.find()
      .select("name email companyName")
      .sort({ createdAt: -1 })
      .lean(),
    LeadModel.find({ stage: { $ne: "lost" } })
      .select("contactName contactEmail companyName stage")
      .sort({ createdAt: -1 })
      .lean(),
    SubscriptionModel.find({ status: "active" })
      .populate("customerId", "name email companyName")
      .lean(),
  ]);

  const customerRecipients: AudienceRecipientDTO[] = customers.map((c) => ({
    name: c.name,
    email: c.email ?? "",
    source: "customer",
    companyName: c.companyName ?? "",
  }));

  const leadRecipients: AudienceRecipientDTO[] = leads.map((l) => ({
    name: l.contactName,
    email: l.contactEmail ?? "",
    source: "lead",
    companyName: l.companyName ?? "",
  }));

  const qualifiedLeadRecipients: AudienceRecipientDTO[] = leads
    .filter((l) => l.stage === "qualified" || l.stage === "proposal" || l.stage === "won")
    .map((l) => ({
      name: l.contactName,
      email: l.contactEmail ?? "",
      source: "lead",
      companyName: l.companyName ?? "",
    }));

  const subscriberRecipients: AudienceRecipientDTO[] = [];
  for (const s of activeSubs) {
    const cust = s.customerId as unknown as {
      name?: string;
      email?: string;
      companyName?: string;
    } | null;
    if (!cust?.email) continue;
    subscriberRecipients.push({
      name: cust.name ?? "Subscriber",
      email: cust.email,
      source: "subscriber",
      companyName: cust.companyName ?? "",
    });
  }

  return {
    bySegment: {
      all_contacts: dedupeRecipients([...customerRecipients, ...leadRecipients]),
      customers: dedupeRecipients(customerRecipients),
      leads: dedupeRecipients(leadRecipients),
      qualified_leads: dedupeRecipients(qualifiedLeadRecipients),
      subscribers: dedupeRecipients(subscriberRecipients),
    },
  };
}

function mapCampaign(
  doc: {
    _id: mongoose.Types.ObjectId;
    campaignCode: string;
    name: string;
    subject: string;
    previewText: string;
    bodyText: string;
    ctaLabel: string;
    ctaUrl: string;
    audienceSegment: AudienceSegment;
    status: CampaignStatus;
    scheduledFor: Date | null;
    sentAt: Date | null;
    recipients: CampaignRecipientSubdocument[];
    sentCount: number;
    deliveredCount: number;
    openedCount: number;
    clickedCount: number;
    createdBy: PopulatedEmployeeRef | null;
    createdAt: Date;
    updatedAt: Date;
  },
  directory: AudienceDirectory
): MarketingCampaignDTO {
  const sentCount = doc.sentCount ?? 0;
  const openedCount = doc.openedCount ?? 0;
  const clickedCount = doc.clickedCount ?? 0;

  return {
    id: doc._id.toString(),
    campaignCode: doc.campaignCode,
    name: doc.name,
    subject: doc.subject,
    previewText: doc.previewText ?? "",
    bodyText: doc.bodyText,
    ctaLabel: doc.ctaLabel || "Explore Storefront",
    ctaUrl: doc.ctaUrl || "/shop",
    audienceSegment: doc.audienceSegment,
    status: doc.status,
    scheduledFor: doc.scheduledFor ? doc.scheduledFor.toISOString() : null,
    sentAt: doc.sentAt ? doc.sentAt.toISOString() : null,
    estimatedAudienceCount:
      doc.status === "sent"
        ? doc.recipients.length
        : directory.bySegment[doc.audienceSegment].length,
    recipients: (doc.recipients ?? []).map((r) => ({
      name: r.name,
      email: r.email,
      source: r.source,
      companyName: r.companyName ?? "",
    })),
    metrics: {
      sentCount,
      deliveredCount: doc.deliveredCount ?? 0,
      openedCount,
      clickedCount,
      openRatePercent:
        sentCount > 0 ? Math.round((openedCount / sentCount) * 100) : 0,
      clickRatePercent:
        sentCount > 0 ? Math.round((clickedCount / sentCount) * 100) : 0,
    },
    createdByName: doc.createdBy?.name ?? "Marketing Team",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function fetchPopulatedCampaign(id: string | mongoose.Types.ObjectId) {
  const [doc, directory] = await Promise.all([
    MarketingCampaignModel.findById(id).populate("createdBy", "name").lean(),
    buildAudienceDirectory(),
  ]);

  if (!doc) {
    throw new ServiceError("Email campaign not found", 404);
  }

  return mapCampaign(
    doc as unknown as Parameters<typeof mapCampaign>[0],
    directory
  );
}

/**
 * Lists all email campaigns alongside live audience segment counts.
 */
export async function listCampaigns(): Promise<{
  campaigns: MarketingCampaignDTO[];
  audienceSummary: Record<AudienceSegment, number>;
  sampleContacts: AudienceRecipientDTO[];
}> {
  await connectToDatabase();

  const [docs, directory] = await Promise.all([
    MarketingCampaignModel.find()
      .populate("createdBy", "name")
      .sort({ createdAt: -1 })
      .lean(),
    buildAudienceDirectory(),
  ]);

  const audienceSummary: Record<AudienceSegment, number> = {
    all_contacts: directory.bySegment.all_contacts.length,
    customers: directory.bySegment.customers.length,
    leads: directory.bySegment.leads.length,
    qualified_leads: directory.bySegment.qualified_leads.length,
    subscribers: directory.bySegment.subscribers.length,
  };

  return {
    campaigns: docs.map((doc) =>
      mapCampaign(doc as unknown as Parameters<typeof mapCampaign>[0], directory)
    ),
    audienceSummary,
    sampleContacts: directory.bySegment.all_contacts.slice(0, 50),
  };
}

/**
 * Creates a draft or scheduled email campaign.
 */
export async function createCampaign(
  input: CreateCampaignInput,
  actorId: string
): Promise<MarketingCampaignDTO> {
  await connectToDatabase();

  const scheduledFor = parseOptionalDate(input.scheduledFor);
  const seq = await getNextSequence("marketing_campaign");
  const campaignCode = formatDocumentNumber("CMP", seq);

  const created = await MarketingCampaignModel.create({
    campaignCode,
    name: input.name,
    subject: input.subject,
    previewText: input.previewText ?? "",
    bodyText: input.bodyText,
    ctaLabel: input.ctaLabel || "Explore Storefront",
    ctaUrl: input.ctaUrl || "/shop",
    audienceSegment: input.audienceSegment,
    status: scheduledFor ? "scheduled" : "draft",
    scheduledFor,
    createdBy: actorId,
  });

  return fetchPopulatedCampaign(created._id);
}

/**
 * Updates a campaign (sent campaigns are locked from body/subject edits).
 */
export async function updateCampaign(
  id: string,
  input: UpdateCampaignInput
): Promise<MarketingCampaignDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid campaign ID", 400);
  }

  const existing = await MarketingCampaignModel.findById(id);
  if (!existing) {
    throw new ServiceError("Email campaign not found", 404);
  }

  if (existing.status === "sent") {
    throw new ServiceError("Already sent campaigns cannot be edited", 400);
  }

  if (input.name !== undefined) existing.name = input.name;
  if (input.subject !== undefined) existing.subject = input.subject;
  if (input.previewText !== undefined) existing.previewText = input.previewText;
  if (input.bodyText !== undefined) existing.bodyText = input.bodyText;
  if (input.ctaLabel !== undefined) existing.ctaLabel = input.ctaLabel;
  if (input.ctaUrl !== undefined) existing.ctaUrl = input.ctaUrl;
  if (input.audienceSegment !== undefined) {
    existing.audienceSegment = input.audienceSegment;
  }
  if (input.scheduledFor !== undefined) {
    existing.scheduledFor = parseOptionalDate(input.scheduledFor);
  }
  if (input.status !== undefined) existing.status = input.status;

  await existing.save();
  return fetchPopulatedCampaign(existing._id);
}

/**
 * Dispatches an email campaign to matching MongoDB CRM & Subscriber contacts,
 * snapshotting recipients and computing delivery metrics.
 */
export async function sendCampaign(id: string): Promise<MarketingCampaignDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid campaign ID", 400);
  }

  const existing = await MarketingCampaignModel.findById(id);
  if (!existing) {
    throw new ServiceError("Email campaign not found", 404);
  }

  if (existing.status === "sent") {
    throw new ServiceError("Campaign has already been dispatched", 400);
  }

  const directory = await buildAudienceDirectory();
  const resolvedRecipients =
    directory.bySegment[existing.audienceSegment] ?? [];

  if (resolvedRecipients.length === 0) {
    throw new ServiceError(
      "Selected audience segment has 0 contacts with valid emails",
      400
    );
  }

  const snapshot = resolvedRecipients.slice(0, 250);
  existing.status = "sent";
  existing.sentAt = new Date();
  existing.recipients = snapshot;
  existing.sentCount = resolvedRecipients.length;
  existing.deliveredCount = resolvedRecipients.length;

  await existing.save();
  return fetchPopulatedCampaign(existing._id);
}

/**
 * Records an open or click engagement event on a dispatched campaign.
 */
export async function recordCampaignEngagement(
  id: string,
  event: "open" | "click"
): Promise<MarketingCampaignDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid campaign ID", 400);
  }

  const existing = await MarketingCampaignModel.findById(id);
  if (!existing) {
    throw new ServiceError("Email campaign not found", 404);
  }
  if (existing.status !== "sent") {
    throw new ServiceError("Engagement can only be recorded on sent campaigns", 400);
  }

  if (event === "open") {
    existing.openedCount = Math.min(
      existing.sentCount,
      (existing.openedCount ?? 0) + 1
    );
  } else {
    existing.clickedCount = Math.min(
      existing.sentCount,
      (existing.clickedCount ?? 0) + 1
    );
    if (existing.openedCount < existing.clickedCount) {
      existing.openedCount = existing.clickedCount;
    }
  }

  await existing.save();
  return fetchPopulatedCampaign(existing._id);
}

/**
 * Deletes an email campaign record.
 */
export async function deleteCampaign(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid campaign ID", 400);
  }

  const deleted = await MarketingCampaignModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new ServiceError("Email campaign not found", 404);
  }
}
