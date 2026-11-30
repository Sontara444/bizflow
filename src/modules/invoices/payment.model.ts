import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@/modules/invoices/invoice.types";

export interface PaymentDocument extends Document {
  invoiceId: Types.ObjectId;
  amountCents: number;
  method: PaymentMethod;
  referenceNote: string;
  paidAt: Date;
  recordedBy: Types.ObjectId;
  createdAt: Date;
}

const PaymentSchema = new Schema<PaymentDocument>(
  {
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
      index: true,
    },
    amountCents: {
      type: Number,
      required: true,
      min: 1,
    },
    method: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
      default: "bank_transfer",
    },
    referenceNote: {
      type: String,
      trim: true,
      default: "",
      maxlength: 300,
    },
    paidAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

export const PaymentModel: Model<PaymentDocument> =
  mongoose.models.Payment ||
  mongoose.model<PaymentDocument>("Payment", PaymentSchema);
