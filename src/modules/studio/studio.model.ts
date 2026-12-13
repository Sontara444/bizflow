import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  AUTOMATION_ACTIONS,
  AUTOMATION_TRIGGERS,
  STUDIO_FIELD_TYPES,
  STUDIO_MODULES,
  type StudioAutomationAction,
  type StudioAutomationTrigger,
  type StudioFieldType,
  type StudioTargetModule,
} from "@/modules/studio/studio.types";

export interface StudioFieldDocument extends Document {
  fieldCode: string;
  targetModule: StudioTargetModule;
  fieldKey: string;
  label: string;
  fieldType: StudioFieldType;
  selectOptions: string[];
  required: boolean;
  showInTable: boolean;
  isActive: boolean;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StudioFieldSchema = new Schema<StudioFieldDocument>(
  {
    fieldCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    targetModule: {
      type: String,
      enum: STUDIO_MODULES,
      required: true,
      index: true,
    },
    fieldKey: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    fieldType: {
      type: String,
      enum: STUDIO_FIELD_TYPES,
      required: true,
      default: "text",
    },
    selectOptions: {
      type: [String],
      default: [],
    },
    required: { type: Boolean, default: false },
    showInTable: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

StudioFieldSchema.index({ targetModule: 1, fieldKey: 1 }, { unique: true });

export const StudioFieldModel: Model<StudioFieldDocument> =
  mongoose.models.StudioField ||
  mongoose.model<StudioFieldDocument>("StudioField", StudioFieldSchema);

export interface StudioAutomationDocument extends Document {
  ruleCode: string;
  name: string;
  targetModule: StudioTargetModule;
  triggerEvent: StudioAutomationTrigger;
  actionType: StudioAutomationAction;
  isActive: boolean;
  runCount: number;
  lastRunAt: Date | null;
  lastRunSummary: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StudioAutomationSchema = new Schema<StudioAutomationDocument>(
  {
    ruleCode: {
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
    targetModule: {
      type: String,
      enum: STUDIO_MODULES,
      required: true,
    },
    triggerEvent: {
      type: String,
      enum: AUTOMATION_TRIGGERS,
      required: true,
    },
    actionType: {
      type: String,
      enum: AUTOMATION_ACTIONS,
      required: true,
      default: "post_to_discuss",
    },
    isActive: { type: Boolean, default: true },
    runCount: { type: Number, default: 0, min: 0 },
    lastRunAt: { type: Date, default: null },
    lastRunSummary: { type: String, trim: true, default: "" },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

export const StudioAutomationModel: Model<StudioAutomationDocument> =
  mongoose.models.StudioAutomation ||
  mongoose.model<StudioAutomationDocument>(
    "StudioAutomation",
    StudioAutomationSchema
  );
