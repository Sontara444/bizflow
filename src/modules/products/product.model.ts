import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ProductDocument extends Document {
  sku: string;
  name: string;
  category: string;
  description: string;
  unitPriceCents: number;
  costPriceCents: number;
  qtyOnHand: number;
  qtyReserved: number;
  reorderLevel: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<ProductDocument>(
  {
    sku: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      default: "Other",
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    unitPriceCents: {
      type: Number,
      required: true,
      min: 0,
    },
    costPriceCents: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    qtyOnHand: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    qtyReserved: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    reorderLevel: {
      type: Number,
      required: true,
      min: 0,
      default: 5,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export const ProductModel: Model<ProductDocument> =
  mongoose.models.Product ||
  mongoose.model<ProductDocument>("Product", ProductSchema);
