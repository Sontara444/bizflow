import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  EMPLOYEE_ROLES,
  type EmployeeRole,
} from "@/modules/employees/employee.types";

export interface EmployeeDocument extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: EmployeeRole;
  department: string;
  jobTitle: string;
  phone: string;
  companyId?: mongoose.Types.ObjectId | null;
  companyName?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const EmployeeSchema = new Schema<EmployeeDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: EMPLOYEE_ROLES,
      default: "sales",
      required: true,
    },
    department: {
      type: String,
      required: true,
      trim: true,
      default: "General",
    },
    jobTitle: {
      type: String,
      required: true,
      trim: true,
      default: "Staff Member",
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      default: null,
    },
    companyName: {
      type: String,
      trim: true,
      default: "",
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

export const EmployeeModel: Model<EmployeeDocument> =
  mongoose.models.Employee ||
  mongoose.model<EmployeeDocument>("Employee", EmployeeSchema);
