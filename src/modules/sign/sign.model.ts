import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  SIGN_CATEGORIES,
  SIGN_STATUSES,
  type SignCategory,
  type SignStatus,
} from "@/modules/sign/sign.types";

export interface SignAuditSubdocument {
  event: string;
  actorName: string;
  timestamp: Date;
}

export interface SignatureRequestDocument extends Document {
  requestCode: string;
  title: string;
  category: SignCategory;
  status: SignStatus;
  signerName: string;
  signerEmail: string;
  customerId: Types.ObjectId | null;
  documentId: Types.ObjectId | null;
  termsText: string;
  expiresAt: Date | null;
  signatureText: string;
  signatureImageUrl: string | null;
  signedAt: Date | null;
  certificateHash: string | null;
  requesterId: Types.ObjectId;
  auditLog: SignAuditSubdocument[];
  createdAt: Date;
  updatedAt: Date;
}

const SignAuditSchema = new Schema<SignAuditSubdocument>(
  {
    event: { type: String, required: true, trim: true },
    actorName: { type: String, required: true, trim: true },
    timestamp: { type: Date, required: true, default: Date.now },
  },
  { _id: false }
);

const SignatureRequestSchema = new Schema<SignatureRequestDocument>(
  {
    requestCode: {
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
      maxlength: 180,
    },
    category: {
      type: String,
      enum: SIGN_CATEGORIES,
      default: "sales_contract",
      required: true,
    },
    status: {
      type: String,
      enum: SIGN_STATUSES,
      default: "sent",
      required: true,
      index: true,
    },
    signerName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    signerEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 180,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
      index: true,
    },
    documentId: {
      type: Schema.Types.ObjectId,
      ref: "ErpDocument",
      default: null,
      index: true,
    },
    termsText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20000,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    signatureText: {
      type: String,
      trim: true,
      default: "",
      maxlength: 120,
    },
    signatureImageUrl: {
      type: String,
      default: null,
    },
    signedAt: {
      type: Date,
      default: null,
    },
    certificateHash: {
      type: String,
      default: null,
    },
    requesterId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    auditLog: {
      type: [SignAuditSchema],
      default: [],
    },
  },
  { timestamps: true }
);

SignatureRequestSchema.index({ status: 1, createdAt: -1 });

export const SignatureRequestModel: Model<SignatureRequestDocument> =
  mongoose.models.SignatureRequest ||
  mongoose.model<SignatureRequestDocument>(
    "SignatureRequest",
    SignatureRequestSchema
  );
