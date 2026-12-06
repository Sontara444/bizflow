import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface WebsitePageDocument extends Document {
  slug: string;
  title: string;
  navLabel: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  bodyContent: string;
  ctaLabel: string;
  ctaHref: string;
  accentColor: string;
  showInNav: boolean;
  includeCatalog: boolean;
  isPublished: boolean;
  sortOrder: number;
  updatedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const WebsitePageSchema = new Schema<WebsitePageDocument>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 80,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    navLabel: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    heroBadge: {
      type: String,
      trim: true,
      default: "BizFlow Storefront",
      maxlength: 80,
    },
    heroTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    heroSubtitle: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    bodyContent: {
      type: String,
      trim: true,
      default: "",
      maxlength: 8000,
    },
    ctaLabel: {
      type: String,
      trim: true,
      default: "Browse Catalog",
      maxlength: 60,
    },
    ctaHref: {
      type: String,
      trim: true,
      default: "#catalog",
      maxlength: 180,
    },
    accentColor: {
      type: String,
      trim: true,
      default: "#714B67",
      maxlength: 20,
    },
    showInNav: {
      type: Boolean,
      default: true,
    },
    includeCatalog: {
      type: Boolean,
      default: false,
    },
    isPublished: {
      type: Boolean,
      default: true,
      index: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
  },
  { timestamps: true }
);

WebsitePageSchema.index({ sortOrder: 1, createdAt: 1 });

export const WebsitePageModel: Model<WebsitePageDocument> =
  mongoose.models.WebsitePage ||
  mongoose.model<WebsitePageDocument>("WebsitePage", WebsitePageSchema);
