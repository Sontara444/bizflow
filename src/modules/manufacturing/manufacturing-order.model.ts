import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  MANUFACTURING_ORDER_STATUSES,
  type ManufacturingOrderStatus,
} from "@/modules/manufacturing/manufacturing.types";

export interface MoComponentSubdocument {
  productId: Types.ObjectId;
  sku: string;
  name: string;
  requiredQty: number;
}

export interface ManufacturingOrderDocument extends Document {
  moNumber: string;
  productId: Types.ObjectId;
  bomId: Types.ObjectId | null;
  quantityToProduce: number;
  status: ManufacturingOrderStatus;
  scheduledDate: Date;
  components: MoComponentSubdocument[];
  responsibleId: Types.ObjectId;
  notes: string;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const MoComponentSchema = new Schema<MoComponentSubdocument>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    sku: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    requiredQty: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const ManufacturingOrderSchema = new Schema<ManufacturingOrderDocument>(
  {
    moNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    bomId: {
      type: Schema.Types.ObjectId,
      ref: "Bom",
      default: null,
    },
    quantityToProduce: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: MANUFACTURING_ORDER_STATUSES,
      default: "draft",
      required: true,
      index: true,
    },
    scheduledDate: {
      type: Date,
      required: true,
    },
    components: {
      type: [MoComponentSchema],
      required: true,
    },
    responsibleId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    notes: { type: String, default: "", trim: true, maxlength: 400 },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ManufacturingOrderSchema.index({ createdAt: -1 });

export const ManufacturingOrderModel: Model<ManufacturingOrderDocument> =
  mongoose.models.ManufacturingOrder ||
  mongoose.model<ManufacturingOrderDocument>(
    "ManufacturingOrder",
    ManufacturingOrderSchema
  );
