import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  CRM_ACTIVITY_STATUSES,
  CRM_ACTIVITY_TYPES,
  type CrmActivityStatus,
  type CrmActivityType,
} from "@/modules/crm/crm.types";

export interface CrmActivityDocument extends Document {
  leadId: Types.ObjectId;
  activityType: CrmActivityType;
  summary: string;
  dueDate: string;
  dueTime: string;
  assignedTo: Types.ObjectId;
  notes: string;
  status: CrmActivityStatus;
  completedAt: Date | null;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CrmActivitySchema = new Schema<CrmActivityDocument>(
  {
    leadId: {
      type: Schema.Types.ObjectId,
      ref: "Lead",
      required: true,
      index: true,
    },
    activityType: {
      type: String,
      enum: CRM_ACTIVITY_TYPES,
      required: true,
      default: "todo",
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 180,
    },
    dueDate: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    dueTime: {
      type: String,
      trim: true,
      default: "",
      maxlength: 10,
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: CRM_ACTIVITY_STATUSES,
      required: true,
      default: "pending",
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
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

if (process.env.NODE_ENV !== "production" && mongoose.models.CrmActivity) {
  mongoose.deleteModel("CrmActivity");
}

export const CrmActivityModel: Model<CrmActivityDocument> =
  mongoose.models.CrmActivity ||
  mongoose.model<CrmActivityDocument>("CrmActivity", CrmActivitySchema);
