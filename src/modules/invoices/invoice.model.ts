import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { SalesOrderItemSubdocument } from "@/modules/sales/sales-order.model";

export type StoredInvoiceStatus = "draft" | "sent" | "partial" | "paid";

export interface InvoiceDocument extends Document {
  invoiceNumber: string;
  salesOrderId: Types.ObjectId;
  customerId: Types.ObjectId;
  status: StoredInvoiceStatus;
  dueDate: Date;
  sentAt: Date | null;
  paidAt: Date | null;
  items: SalesOrderItemSubdocument[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  amountPaidCents: number;
  notes: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceItemSchema = new Schema<SalesOrderItemSubdocument>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    sku: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceCents: { type: Number, required: true, min: 0 },
    lineTotalCents: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const InvoiceSchema = new Schema<InvoiceDocument>(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    salesOrderId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrder",
      required: true,
      unique: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["draft", "sent", "partial", "paid"],
      default: "draft",
      required: true,
      index: true,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    sentAt: {
      type: Date,
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    items: {
      type: [InvoiceItemSchema],
      required: true,
    },
    subtotalCents: {
      type: Number,
      required: true,
      min: 0,
    },
    taxRatePercent: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    taxCents: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    totalCents: {
      type: Number,
      required: true,
      min: 0,
    },
    amountPaidCents: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

export const InvoiceModel: Model<InvoiceDocument> =
  mongoose.models.Invoice ||
  mongoose.model<InvoiceDocument>("Invoice", InvoiceSchema);
