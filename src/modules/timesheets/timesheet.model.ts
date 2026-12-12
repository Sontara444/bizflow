import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  TIMESHEET_STATUSES,
  type TimesheetStatus,
} from "@/modules/timesheets/timesheet.types";

export interface TimesheetEntryDocument extends Document {
  entryCode: string;
  employeeId: Types.ObjectId;
  projectId: Types.ObjectId;
  taskId: Types.ObjectId | null;
  workDate: Date;
  hours: number;
  billable: boolean;
  hourlyRateCents: number;
  description: string;
  status: TimesheetStatus;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TimesheetEntrySchema = new Schema<TimesheetEntryDocument>(
  {
    entryCode: {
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
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    taskId: {
      type: Schema.Types.ObjectId,
      ref: "ProjectTask",
      default: null,
      index: true,
    },
    workDate: {
      type: Date,
      required: true,
      index: true,
    },
    hours: {
      type: Number,
      required: true,
      min: 0.25,
      max: 24,
    },
    billable: {
      type: Boolean,
      required: true,
      default: true,
    },
    hourlyRateCents: {
      type: Number,
      required: true,
      min: 0,
      default: 7500,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: TIMESHEET_STATUSES,
      required: true,
      default: "submitted",
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

TimesheetEntrySchema.index({ workDate: -1, createdAt: -1 });
TimesheetEntrySchema.index({ projectId: 1, workDate: -1 });

export const TimesheetEntryModel: Model<TimesheetEntryDocument> =
  mongoose.models.TimesheetEntry ||
  mongoose.model<TimesheetEntryDocument>(
    "TimesheetEntry",
    TimesheetEntrySchema
  );
