import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  AUDIENCE_SEGMENTS,
  CAMPAIGN_STATUSES,
  type AudienceSegment,
  type CampaignStatus,
} from "@/modules/marketing/marketing.types";

export interface CampaignRecipientSubdocument {
  name: string;
  email: string;
  source: "customer" | "lead" | "subscriber";
  companyName: string;
}

export interface MarketingCampaignDocument extends Document {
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
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CampaignRecipientSchema = new Schema<CampaignRecipientSubdocument>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    source: {
      type: String,
      enum: ["customer", "lead", "subscriber"],
      required: true,
    },
    companyName: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const MarketingCampaignSchema = new Schema<MarketingCampaignDocument>(
  {
    campaignCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 180,
    },
    previewText: {
      type: String,
      trim: true,
      default: "",
      maxlength: 220,
    },
    bodyText: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 15000,
    },
    ctaLabel: {
      type: String,
      trim: true,
      default: "Explore Storefront",
      maxlength: 60,
    },
    ctaUrl: {
      type: String,
      trim: true,
      default: "/shop",
      maxlength: 300,
    },
    audienceSegment: {
      type: String,
      enum: AUDIENCE_SEGMENTS,
      default: "all_contacts",
      required: true,
    },
    status: {
      type: String,
      enum: CAMPAIGN_STATUSES,
      default: "draft",
      required: true,
      index: true,
    },
    scheduledFor: { type: Date, default: null },
    sentAt: { type: Date, default: null },
    recipients: {
      type: [CampaignRecipientSchema],
      default: [],
    },
    sentCount: { type: Number, default: 0, min: 0 },
    deliveredCount: { type: Number, default: 0, min: 0 },
    openedCount: { type: Number, default: 0, min: 0 },
    clickedCount: { type: Number, default: 0, min: 0 },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

MarketingCampaignSchema.index({ createdAt: -1 });

export const MarketingCampaignModel: Model<MarketingCampaignDocument> =
  mongoose.models.MarketingCampaign ||
  mongoose.model<MarketingCampaignDocument>(
    "MarketingCampaign",
    MarketingCampaignSchema
  );
