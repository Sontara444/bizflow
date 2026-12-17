import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface CompanyDocument extends Document {
  companyCode: string;
  name: string;
  slug: string;
  ownerEmployeeId: mongoose.Types.ObjectId | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CompanySchema = new Schema<CompanyDocument>(
  {
    companyCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    ownerEmployeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

export const CompanyModel: Model<CompanyDocument> =
  mongoose.models.Company ||
  mongoose.model<CompanyDocument>("Company", CompanySchema);
