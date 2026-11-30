import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  SALES_ORDER_STATUSES,
  type SalesOrderStatus,
} from "@/modules/sales/sales.types";

export interface SalesOrderItemSubdocument {
  productId: Types.ObjectId;
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface SalesOrderDocument extends Document {
  orderNumber: string;
  customerId: Types.ObjectId;
  leadId: Types.ObjectId | null;
  salespersonId: Types.ObjectId;
  status: SalesOrderStatus;
  items: SalesOrderItemSubdocument[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  notes: string;
  confirmedAt: Date | null;
  fulfilledAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const SalesOrderItemSchema = new Schema<SalesOrderItemSubdocument>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    sku: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPriceCents: {
      type: Number,
      required: true,
      min: 0,
    },
    lineTotalCents: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const SalesOrderSchema = new Schema<SalesOrderDocument>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    leadId: {
      type: Schema.Types.ObjectId,
      ref: "Lead",
      default: null,
    },
    salespersonId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    status: {
      type: String,
      enum: SALES_ORDER_STATUSES,
      default: "quotation",
      required: true,
      index: true,
    },
    items: {
      type: [SalesOrderItemSchema],
      required: true,
      validate: {
        validator: (val: SalesOrderItemSubdocument[]) => val.length > 0,
        message: "Sales order must include at least one line item.",
      },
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
      max: 50,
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
    notes: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
    fulfilledAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const SalesOrderModel: Model<SalesOrderDocument> =
  mongoose.models.SalesOrder ||
  mongoose.model<SalesOrderDocument>("SalesOrder", SalesOrderSchema);
