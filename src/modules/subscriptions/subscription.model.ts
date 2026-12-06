import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  BILLING_INTERVALS,
  SUBSCRIPTION_STATUSES,
  type BillingInterval,
  type SubscriptionStatus,
} from "@/modules/subscriptions/subscription.types";

export interface SubscriptionLineSubdocument {
  productId: Types.ObjectId;
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface RenewalRecordSubdocument {
  invoiceId: Types.ObjectId;
  invoiceNumber: string;
  salesOrderId: Types.ObjectId;
  amountCents: number;
  billedAt: Date;
}

export interface SubscriptionDocument extends Document {
  subscriptionCode: string;
  planName: string;
  customerId: Types.ObjectId;
  salespersonId: Types.ObjectId;
  status: SubscriptionStatus;
  billingInterval: BillingInterval;
  startDate: Date;
  nextBillingDate: Date;
  items: SubscriptionLineSubdocument[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  notes: string;
  renewalHistory: RenewalRecordSubdocument[];
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionLineSchema = new Schema<SubscriptionLineSubdocument>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sku: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceCents: { type: Number, required: true, min: 0 },
    lineTotalCents: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const RenewalRecordSchema = new Schema<RenewalRecordSubdocument>(
  {
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", required: true },
    invoiceNumber: { type: String, required: true, trim: true },
    salesOrderId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrder",
      required: true,
    },
    amountCents: { type: Number, required: true, min: 0 },
    billedAt: { type: Date, required: true, default: () => new Date() },
  },
  { _id: false }
);

const SubscriptionSchema = new Schema<SubscriptionDocument>(
  {
    subscriptionCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    planName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    salespersonId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    status: {
      type: String,
      enum: SUBSCRIPTION_STATUSES,
      default: "active",
      required: true,
      index: true,
    },
    billingInterval: {
      type: String,
      enum: BILLING_INTERVALS,
      default: "monthly",
      required: true,
    },
    startDate: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    nextBillingDate: {
      type: Date,
      required: true,
      index: true,
    },
    items: {
      type: [SubscriptionLineSchema],
      required: true,
    },
    subtotalCents: { type: Number, required: true, min: 0 },
    taxRatePercent: { type: Number, required: true, min: 0, default: 10 },
    taxCents: { type: Number, required: true, min: 0 },
    totalCents: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true, default: "", maxlength: 500 },
    renewalHistory: {
      type: [RenewalRecordSchema],
      default: [],
    },
  },
  { timestamps: true }
);

SubscriptionSchema.index({ createdAt: -1 });

export const SubscriptionModel: Model<SubscriptionDocument> =
  mongoose.models.Subscription ||
  mongoose.model<SubscriptionDocument>("Subscription", SubscriptionSchema);
