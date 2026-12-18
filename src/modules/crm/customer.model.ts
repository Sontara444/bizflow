import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  CUSTOMER_TYPES,
  type CustomerType,
} from "@/modules/crm/crm.types";

export interface CustomerDocument extends Document {
  customerType: CustomerType;
  name: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  mobile: string;
  website: string;
  street: string;
  city: string;
  state: string;
  country: string;
  zipCode: string;
  address: string;
  notes: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<CustomerDocument>(
  {
    customerType: {
      type: String,
      enum: CUSTOMER_TYPES,
      default: "company",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    companyName: {
      type: String,
      trim: true,
      default: "",
      maxlength: 140,
    },
    contactPerson: {
      type: String,
      trim: true,
      default: "",
      maxlength: 120,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      default: "",
      maxlength: 30,
    },
    mobile: {
      type: String,
      trim: true,
      default: "",
      maxlength: 30,
    },
    website: {
      type: String,
      trim: true,
      default: "",
      maxlength: 240,
    },
    street: {
      type: String,
      trim: true,
      default: "",
      maxlength: 200,
    },
    city: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },
    state: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },
    country: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },
    zipCode: {
      type: String,
      trim: true,
      default: "",
      maxlength: 30,
    },
    address: {
      type: String,
      trim: true,
      default: "",
      maxlength: 400,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

CustomerSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: "string", $gt: "" } },
  }
);

if (process.env.NODE_ENV !== "production" && mongoose.models.Customer) {
  mongoose.deleteModel("Customer");
}

export const CustomerModel: Model<CustomerDocument> =
  mongoose.models.Customer ||
  mongoose.model<CustomerDocument>("Customer", CustomerSchema);
