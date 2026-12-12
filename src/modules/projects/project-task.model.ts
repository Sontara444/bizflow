import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  TASK_PRIORITIES,
  TASK_STAGES,
  type TaskPriority,
  type TaskStage,
} from "@/modules/projects/project.types";

export interface ProjectTaskDocument extends Document {
  taskCode: string;
  projectId: Types.ObjectId;
  title: string;
  description: string;
  stage: TaskStage;
  priority: TaskPriority;
  assigneeId: Types.ObjectId | null;
  dueDate: Date | null;
  estimatedHours: number;
  loggedHours: number;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectTaskSchema = new Schema<ProjectTaskDocument>(
  {
    taskCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 180,
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },
    stage: {
      type: String,
      enum: TASK_STAGES,
      default: "todo",
      required: true,
      index: true,
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: "medium",
      required: true,
    },
    assigneeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
      index: true,
    },
    dueDate: { type: Date, default: null },
    estimatedHours: { type: Number, required: true, min: 0, default: 4 },
    loggedHours: { type: Number, required: true, min: 0, default: 0 },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

ProjectTaskSchema.index({ projectId: 1, stage: 1 });

export const ProjectTaskModel: Model<ProjectTaskDocument> =
  mongoose.models.ProjectTask ||
  mongoose.model<ProjectTaskDocument>("ProjectTask", ProjectTaskSchema);
