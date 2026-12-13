import { z } from "zod";
import { AUDIENCE_SEGMENTS } from "@/modules/marketing/marketing.types";

export const createCampaignSchema = z.object({
  name: z.string().trim().min(2, "Campaign name is required").max(140),
  subject: z.string().trim().min(2, "Email subject line is required").max(180),
  previewText: z.string().trim().max(220).optional(),
  bodyText: z
    .string()
    .trim()
    .min(5, "Campaign body content is required")
    .max(15000),
  ctaLabel: z.string().trim().max(60).optional(),
  ctaUrl: z.string().trim().max(300).optional(),
  audienceSegment: z.enum(AUDIENCE_SEGMENTS).default("all_contacts"),
  scheduledFor: z.string().nullable().optional(),
});

export const updateCampaignSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  subject: z.string().trim().min(2).max(180).optional(),
  previewText: z.string().trim().max(220).optional(),
  bodyText: z.string().trim().min(5).max(15000).optional(),
  ctaLabel: z.string().trim().max(60).optional(),
  ctaUrl: z.string().trim().max(300).optional(),
  audienceSegment: z.enum(AUDIENCE_SEGMENTS).optional(),
  scheduledFor: z.string().nullable().optional(),
  status: z.enum(["draft", "scheduled"]).optional(),
});

export const recordEngagementSchema = z.object({
  event: z.enum(["open", "click"]),
});

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;
export type RecordEngagementInput = z.infer<typeof recordEngagementSchema>;
