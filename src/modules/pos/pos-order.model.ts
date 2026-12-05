import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  POS_PAYMENT_METHODS,
  type PosPaymentMethod,
} from "@/modules/pos/pos.types";

export interface PosOrderLineSubdocument {
  productId: Types.ObjectId;
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  discountPercent: number;
  lineTotalCents: number;
}

export interface PosOrderDocument extends Document {
  receiptNumber: string;
  sessionId: Types.ObjectId;
  cashierId: Types.ObjectId;
  customerName: string;
  paymentMethod: PosPaymentMethod;
  items: PosOrderLineSubdocument[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  amountTenderedCents: number;
  changeGivenCents: number;
  createdAt: Date;
}

const PosOrderLineSchema = new Schema<PosOrderLineSubdocument>(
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
    discountPercent: { type: Number, required: true, min: 0, max: 100, default: 0 },
    lineTotalCents: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const PosOrderSchema = new Schema<PosOrderDocument>(
  {
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: "PosSession",
      required: true,
      index: true,
    },
    cashierId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    customerName: {
      type: String,
      trim: true,
      default: "Walk-in Customer",
    },
    paymentMethod: {
      type: String,
      enum: POS_PAYMENT_METHODS,
      required: true,
    },
    items: {
      type: [PosOrderLineSchema],
      required: true,
    },
    subtotalCents: { type: Number, required: true, min: 0 },
    taxRatePercent: { type: Number, required: true, min: 0, max: 50, default: 10 },
    taxCents: { type: Number, required: true, min: 0 },
    totalCents: { type: Number, required: true, min: 0 },
    amountTenderedCents: { type: Number, required: true, min: 0 },
    changeGivenCents: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

PosOrderSchema.index({ createdAt: -1 });

export const PosOrderModel: Model<PosOrderDocument> =
  mongoose.models.PosOrder ||
  mongoose.model<PosOrderDocument>("PosOrder", PosOrderSchema);
