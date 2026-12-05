import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface PosSessionDocument extends Document {
  sessionCode: string;
  registerName: string;
  cashierId: Types.ObjectId;
  status: "open" | "closed";
  openingFloatCents: number;
  closingCashCents: number | null;
  totalSalesCents: number;
  orderCount: number;
  openedAt: Date;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const PosSessionSchema = new Schema<PosSessionDocument>(
  {
    sessionCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    registerName: {
      type: String,
      required: true,
      trim: true,
      default: "Main Counter",
    },
    cashierId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    status: {
      type: String,
      enum: ["open", "closed"],
      default: "open",
      required: true,
      index: true,
    },
    openingFloatCents: { type: Number, required: true, min: 0, default: 0 },
    closingCashCents: { type: Number, min: 0, default: null },
    totalSalesCents: { type: Number, required: true, min: 0, default: 0 },
    orderCount: { type: Number, required: true, min: 0, default: 0 },
    openedAt: { type: Date, required: true, default: () => new Date() },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

PosSessionSchema.index({ openedAt: -1 });

export const PosSessionModel: Model<PosSessionDocument> =
  mongoose.models.PosSession ||
  mongoose.model<PosSessionDocument>("PosSession", PosSessionSchema);
