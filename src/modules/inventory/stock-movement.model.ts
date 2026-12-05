import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  STOCK_MOVEMENT_TYPES,
  type StockMovementType,
} from "@/modules/inventory/inventory.types";

export interface StockMovementDocument extends Document {
  productId: Types.ObjectId;
  type: StockMovementType;
  quantityChange: number;
  previousOnHand: number;
  newOnHand: number;
  referenceType:
    | "InitialStock"
    | "Manual"
    | "SalesOrder"
    | "PurchaseOrder"
    | "ManufacturingOrder"
    | "PosOrder";
  referenceLabel: string;
  note: string;
  performedBy: Types.ObjectId;
  createdAt: Date;
}

const StockMovementSchema = new Schema<StockMovementDocument>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: STOCK_MOVEMENT_TYPES,
      required: true,
    },
    quantityChange: {
      type: Number,
      required: true,
    },
    previousOnHand: {
      type: Number,
      required: true,
      min: 0,
    },
    newOnHand: {
      type: Number,
      required: true,
      min: 0,
    },
    referenceType: {
      type: String,
      enum: [
        "InitialStock",
        "Manual",
        "SalesOrder",
        "PurchaseOrder",
        "ManufacturingOrder",
        "PosOrder",
      ],
      required: true,
      default: "Manual",
    },
    referenceLabel: {
      type: String,
      trim: true,
      default: "Manual Entry",
    },
    note: {
      type: String,
      trim: true,
      default: "",
      maxlength: 300,
    },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

export const StockMovementModel: Model<StockMovementDocument> =
  mongoose.models.StockMovement ||
  mongoose.model<StockMovementDocument>("StockMovement", StockMovementSchema);
