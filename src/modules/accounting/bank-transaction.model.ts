import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { JournalChannel } from "@/modules/accounting/accounting.types";

export interface BankTransactionDocument extends Document {
  date: Date;
  label: string;
  partnerName: string;
  journal: JournalChannel;
  amountCents: number;
  reference: string;
  reconciled: boolean;
  vendorBillId?: Types.ObjectId | null;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const BankTransactionSchema = new Schema<BankTransactionDocument>(
  {
    date: {
      type: Date,
      required: true,
      index: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    partnerName: {
      type: String,
      default: "",
      trim: true,
    },
    journal: {
      type: String,
      enum: ["bank", "cash"],
      required: true,
      index: true,
    },
    amountCents: {
      type: Number,
      required: true,
    },
    reference: {
      type: String,
      default: "",
      trim: true,
    },
    reconciled: {
      type: Boolean,
      default: false,
      required: true,
      index: true,
    },
    vendorBillId: {
      type: Schema.Types.ObjectId,
      ref: "VendorBill",
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

BankTransactionSchema.index({ date: -1, createdAt: -1 });

export const BankTransactionModel: Model<BankTransactionDocument> =
  mongoose.models.BankTransaction ||
  mongoose.model<BankTransactionDocument>(
    "BankTransaction",
    BankTransactionSchema
  );
