import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  SHIFT_STATUSES,
  type ShiftStatus,
} from "@/modules/planning/planning.types";

export interface PlanningShiftDocument extends Document {
  shiftCode: string;
  employeeId: Types.ObjectId | null;
  projectId: Types.ObjectId | null;
  roleTitle: string;
  startDate: Date;
  endDate: Date;
  allocatedHours: number;
  status: ShiftStatus;
  notes: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PlanningShiftSchema = new Schema<PlanningShiftDocument>(
  {
    shiftCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    employeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
      index: true,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      default: null,
      index: true,
    },
    roleTitle: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    startDate: {
      type: Date,
      required: true,
      index: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    allocatedHours: {
      type: Number,
      required: true,
      min: 0.5,
      max: 240,
      default: 8,
    },
    status: {
      type: String,
      enum: SHIFT_STATUSES,
      required: true,
      default: "draft",
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

PlanningShiftSchema.index({ startDate: 1, employeeId: 1 });

export const PlanningShiftModel: Model<PlanningShiftDocument> =
  mongoose.models.PlanningShift ||
  mongoose.model<PlanningShiftDocument>("PlanningShift", PlanningShiftSchema);
