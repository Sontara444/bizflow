import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { LEAD_STAGES, type LeadStage } from "@/modules/crm/crm.types";

export interface LeadNoteSubdocument {
  _id: Types.ObjectId;
  text: string;
  author: Types.ObjectId;
  createdAt: Date;
}

export interface LeadDocument extends Document {
  title: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  companyName: string;
  estimatedValueCents: number;
  priority: number;
  stage: LeadStage;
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
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    contactEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    contactPhone: {
      type: String,
      trim: true,
      default: "",
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    estimatedValueCents: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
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

export const LeadModel: Model<LeadDocument> =
  mongoose.models.Lead || mongoose.model<LeadDocument>("Lead", LeadSchema);
