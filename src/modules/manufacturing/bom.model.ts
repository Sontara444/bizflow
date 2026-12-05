import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface BomComponentSubdocument {
  productId: Types.ObjectId;
  sku: string;
  name: string;
  quantityPerUnit: number;
}

export interface BomDocument extends Document {
  bomCode: string;
  productId: Types.ObjectId;
  quantityProduced: number;
  components: BomComponentSubdocument[];
  notes: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const BomComponentSchema = new Schema<BomComponentSubdocument>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    sku: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    quantityPerUnit: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const BomSchema = new Schema<BomDocument>(
  {
    bomCode: {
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
    quantityProduced: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    components: {
      type: [BomComponentSchema],
      required: true,
    },
    notes: { type: String, default: "", trim: true, maxlength: 400 },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

export const BomModel: Model<BomDocument> =
  mongoose.models.Bom || mongoose.model<BomDocument>("Bom", BomSchema);
