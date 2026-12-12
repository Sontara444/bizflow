import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  LEAVE_STATUSES,
  LEAVE_TYPES,
  type LeaveStatus,
  type LeaveType,
} from "@/modules/employees/employee.types";

export interface LeaveRequestDocument extends Document {
  leaveNumber: string;
  employeeId: Types.ObjectId;
  leaveType: LeaveType;
  startDate: Date;
  endDate: Date;
  daysCount: number;
  reason: string;
  status: LeaveStatus;
  reviewedBy: Types.ObjectId | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const LeaveRequestSchema = new Schema<LeaveRequestDocument>(
  {
    leaveNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    employeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    leaveType: {
      type: String,
      enum: LEAVE_TYPES,
      default: "vacation",
      required: true,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    daysCount: { type: Number, required: true, min: 1 },
    reason: { type: String, trim: true, default: "", maxlength: 500 },
    status: {
      type: String,
      enum: LEAVE_STATUSES,
      default: "pending",
      required: true,
      index: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

LeaveRequestSchema.index({ createdAt: -1 });

export const LeaveRequestModel: Model<LeaveRequestDocument> =
  mongoose.models.LeaveRequest ||
  mongoose.model<LeaveRequestDocument>("LeaveRequest", LeaveRequestSchema);
