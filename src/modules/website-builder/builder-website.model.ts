import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  BUILDER_SECTION_TYPES,
  BUILDER_SITE_STATUSES,
  type BuilderSectionType,
  type BuilderWebsiteStatus,
} from "@/modules/website-builder/builder-website.types";

export interface BuilderSectionSubdocument {
  id: string;
  type: BuilderSectionType;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  order: number;
}

export interface BuilderWebsiteDocument extends Document {
  siteCode: string;
  name: string;
  slug: string;
  status: BuilderWebsiteStatus;
  themeAccent: string;
  sections: BuilderSectionSubdocument[];
  publishedAt: Date | null;
  ownerId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const BuilderSectionSchema = new Schema<BuilderSectionSubdocument>(
  {
    id: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: BUILDER_SECTION_TYPES,
      required: true,
    },
    heading: { type: String, required: true, trim: true, maxlength: 180 },
    body: { type: String, trim: true, default: "", maxlength: 4000 },
    ctaLabel: { type: String, trim: true, default: "", maxlength: 60 },
    ctaHref: { type: String, trim: true, default: "/shop", maxlength: 300 },
    order: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false }
);

const BuilderWebsiteSchema = new Schema<BuilderWebsiteDocument>(
  {
    siteCode: {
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
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    status: {
      type: String,
      enum: BUILDER_SITE_STATUSES,
      default: "draft",
      required: true,
      index: true,
    },
    themeAccent: {
      type: String,
      trim: true,
      default: "#714B67",
    },
    sections: {
      type: [BuilderSectionSchema],
      default: [],
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

BuilderWebsiteSchema.index({ updatedAt: -1 });

export const BuilderWebsiteModel: Model<BuilderWebsiteDocument> =
  mongoose.models.BuilderWebsite ||
  mongoose.model<BuilderWebsiteDocument>(
    "BuilderWebsite",
    BuilderWebsiteSchema
  );
