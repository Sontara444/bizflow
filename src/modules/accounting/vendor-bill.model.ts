import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { VendorBillStatus } from "@/modules/accounting/accounting.types";

export interface VendorBillLineSubdocument {
  productSku: string;
  productName: string;
  label: string;
  account: string;
  quantity: number;
  unitPriceCents: number;
  taxPercent: number;
  lineSubtotalCents: number;
  lineTaxCents: number;
  lineTotalCents: number;
}

export interface VendorBillDocument extends Document {
  billNumber: string;
  vendorName: string;
  vendorAddress: string;
  billReference: string;
  billDate: Date;
  dueDate: Date;
  accountingDate: Date;
  paymentTerms: string;
  recipientBank: string;
  journal: string;
  status: VendorBillStatus;
  lines: VendorBillLineSubdocument[];
  untaxedCents: number;
  taxCents: number;
  totalCents: number;
  amountPaidCents: number;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const VendorBillLineSchema = new Schema<VendorBillLineSubdocument>(
  {
    productSku: { type: String, required: true, trim: true },
    productName: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    account: { type: String, required: true, trim: true, default: "600000 Expenses" },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceCents: { type: Number, required: true, min: 0 },
    taxPercent: { type: Number, required: true, min: 0, max: 50 },
    lineSubtotalCents: { type: Number, required: true, min: 0 },
    lineTaxCents: { type: Number, required: true, min: 0 },
    lineTotalCents: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const VendorBillSchema = new Schema<VendorBillDocument>(
  {
    billNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    vendorName: {
      type: String,
      required: true,
      trim: true,
    },
    vendorAddress: {
      type: String,
      default: "",
      trim: true,
    },
    billReference: {
      type: String,
      default: "",
      trim: true,
    },
    billDate: {
      type: Date,
      required: true,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    accountingDate: {
      type: Date,
      required: true,
    },
    paymentTerms: {
      type: String,
      default: "Net 30 Days",
      trim: true,
    },
    recipientBank: {
      type: String,
      default: "Primary Operating Account",
      trim: true,
    },
    journal: {
      type: String,
      default: "Vendor Bills",
      trim: true,
    },
    status: {
      type: String,
      enum: ["draft", "posted", "paid"],
      default: "draft",
      required: true,
      index: true,
    },
    lines: {
      type: [VendorBillLineSchema],
      required: true,
    },
    untaxedCents: { type: Number, required: true, min: 0 },
    taxCents: { type: Number, required: true, min: 0 },
    totalCents: { type: Number, required: true, min: 0 },
    amountPaidCents: { type: Number, required: true, min: 0, default: 0 },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

VendorBillSchema.index({ createdAt: -1 });

export const VendorBillModel: Model<VendorBillDocument> =
  mongoose.models.VendorBill ||
  mongoose.model<VendorBillDocument>("VendorBill", VendorBillSchema);
