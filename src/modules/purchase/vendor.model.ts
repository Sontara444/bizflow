import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface VendorDocument extends Document {
  name: string;
  email: string;
  phone: string;
  address: string;
  paymentTerms: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const VendorSchema = new Schema<VendorDocument>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    email: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    address: {
      type: String,
      default: "",
      trim: true,
    },
    paymentTerms: {
      type: String,
      default: "Net 30 Days",
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

export const VendorModel: Model<VendorDocument> =
  mongoose.models.Vendor ||
  mongoose.model<VendorDocument>("Vendor", VendorSchema);
