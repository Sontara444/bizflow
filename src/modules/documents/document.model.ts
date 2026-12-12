import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  DOCUMENT_FOLDERS,
  DOCUMENT_STATUSES,
  DOCUMENT_TYPES,
  type DocumentFolder,
  type ErpDocumentStatus,
  type ErpDocumentType,
} from "@/modules/documents/document.types";

export interface ErpDocumentRecord extends Document {
  docCode: string;
  title: string;
  folder: DocumentFolder;
  docType: ErpDocumentType;
  status: ErpDocumentStatus;
  tags: string[];
  ownerId: Types.ObjectId;
  projectId: Types.ObjectId | null;
  customerId: Types.ObjectId | null;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  externalUrl: string;
  contentText: string;
  fileDataUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const ErpDocumentSchema = new Schema<ErpDocumentRecord>(
  {
    docCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    folder: {
      type: String,
      enum: DOCUMENT_FOLDERS,
      default: "general",
      required: true,
      index: true,
    },
    docType: {
      type: String,
      enum: DOCUMENT_TYPES,
      default: "pdf",
      required: true,
    },
    status: {
      type: String,
      enum: DOCUMENT_STATUSES,
      default: "inbox",
      required: true,
      index: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      default: null,
      index: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
      index: true,
    },
    fileName: {
      type: String,
      trim: true,
      default: "",
      maxlength: 255,
    },
    mimeType: {
      type: String,
      trim: true,
      default: "text/plain",
      maxlength: 120,
    },
    fileSizeBytes: {
      type: Number,
      min: 0,
      default: 0,
    },
    externalUrl: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    contentText: {
      type: String,
      trim: true,
      default: "",
      maxlength: 12000,
    },
    fileDataUrl: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

ErpDocumentSchema.index({ folder: 1, status: 1, createdAt: -1 });

export const ErpDocumentModel: Model<ErpDocumentRecord> =
  mongoose.models.ErpDocument ||
  mongoose.model<ErpDocumentRecord>("ErpDocument", ErpDocumentSchema);
