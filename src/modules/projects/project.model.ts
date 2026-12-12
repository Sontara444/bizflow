import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  PROJECT_STATUSES,
  type ProjectStatus,
} from "@/modules/projects/project.types";

export interface ProjectDocument extends Document {
  projectCode: string;
  name: string;
  description: string;
  status: ProjectStatus;
  customerId: Types.ObjectId | null;
  managerId: Types.ObjectId;
  startDate: Date | null;
  targetDate: Date | null;
  budgetCents: number;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectSchema = new Schema<ProjectDocument>(
  {
    projectCode: {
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
      maxlength: 140,
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: "active",
      required: true,
      index: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
      index: true,
    },
    managerId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    startDate: { type: Date, default: null },
    targetDate: { type: Date, default: null },
    budgetCents: { type: Number, required: true, min: 0, default: 0 },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

ProjectSchema.index({ createdAt: -1 });

export const ProjectModel: Model<ProjectDocument> =
  mongoose.models.Project ||
  mongoose.model<ProjectDocument>("Project", ProjectSchema);
