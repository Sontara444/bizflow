import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { LEAD_STAGES, type LeadStage } from "@/modules/crm/crm.types";

export interface LeadNoteSubdocument {
  _id: Types.ObjectId;
  text: string;
  author: Types.ObjectId;
  createdAt: Date;
  updatedAt?: Date;
}

export interface LeadDocument extends Document {
  title: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  companyName: string;
  estimatedValueCents: number;
  probability: number;
  expectedClosingDate: Date | null;
  priority: number;
  stage: LeadStage;
  description: string;
  assignedTo: Types.ObjectId;
  convertedCustomerId: Types.ObjectId | null;
  notes: LeadNoteSubdocument[];
  createdAt: Date;
  updatedAt: Date;
}

const LeadNoteSchema = new Schema<LeadNoteSubdocument>(
  {
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
    },
  },
  { _id: true }
);

const LeadSchema = new Schema<LeadDocument>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    contactName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    contactEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },
    contactPhone: {
      type: String,
      trim: true,
      default: "",
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: 140,
      default: "",
    },
    estimatedValueCents: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    probability: {
      type: Number,
      min: 0,
      max: 100,
      default: 20,
    },
    expectedClosingDate: {
      type: Date,
      default: null,
    },
    priority: {
      type: Number,
      min: 0,
      max: 3,
      default: 1,
    },
    stage: {
      type: String,
      enum: LEAD_STAGES,
      default: "new",
      required: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    convertedCustomerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
    },
    notes: {
      type: [LeadNoteSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

LeadSchema.index({ priority: 1, stage: 1 });
LeadSchema.index({ assignedTo: 1, stage: 1 });
LeadSchema.index({ convertedCustomerId: 1 });
LeadSchema.index({ expectedClosingDate: 1 });
LeadSchema.index({ estimatedValueCents: -1 });
LeadSchema.index({ probability: -1 });
LeadSchema.index({ createdAt: -1 });

if (process.env.NODE_ENV !== "production" && mongoose.models.Lead) {
  mongoose.deleteModel("Lead");
}

export const LeadModel: Model<LeadDocument> =
  mongoose.models.Lead || mongoose.model<LeadDocument>("Lead", LeadSchema);
