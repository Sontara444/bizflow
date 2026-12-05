import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  PURCHASE_ORDER_STATUSES,
  type PurchaseOrderStatus,
} from "@/modules/purchase/purchase.types";

export interface PurchaseOrderLineSubdocument {
  productId: Types.ObjectId;
  sku: string;
  name: string;
  quantity: number;
  unitCostCents: number;
  lineTotalCents: number;
}

export interface PurchaseOrderDocument extends Document {
  orderNumber: string;
  vendorId: Types.ObjectId;
  buyerId: Types.ObjectId;
  status: PurchaseOrderStatus;
  expectedDate: Date;
  items: PurchaseOrderLineSubdocument[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  notes: string;
  vendorBillId: Types.ObjectId | null;
  receivedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const PurchaseOrderLineSchema = new Schema<PurchaseOrderLineSubdocument>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    sku: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitCostCents: { type: Number, required: true, min: 0 },
    lineTotalCents: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const PurchaseOrderSchema = new Schema<PurchaseOrderDocument>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    vendorId: {
      type: Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },
    buyerId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    status: {
      type: String,
      enum: PURCHASE_ORDER_STATUSES,
      default: "rfq",
      required: true,
      index: true,
    },
    expectedDate: {
      type: Date,
      required: true,
    },
    items: {
      type: [PurchaseOrderLineSchema],
      required: true,
    },
    subtotalCents: { type: Number, required: true, min: 0 },
    taxRatePercent: { type: Number, required: true, min: 0, max: 50, default: 10 },
    taxCents: { type: Number, required: true, min: 0 },
    totalCents: { type: Number, required: true, min: 0 },
    notes: { type: String, default: "", trim: true, maxlength: 500 },
    vendorBillId: {
      type: Schema.Types.ObjectId,
      ref: "VendorBill",
      default: null,
    },
    receivedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

PurchaseOrderSchema.index({ createdAt: -1 });

export const PurchaseOrderModel: Model<PurchaseOrderDocument> =
  mongoose.models.PurchaseOrder ||
  mongoose.model<PurchaseOrderDocument>("PurchaseOrder", PurchaseOrderSchema);
