import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  CHANNEL_TYPES,
  REF_MODULES,
  type DiscussChannelType,
  type DiscussRefModule,
} from "@/modules/discuss/discuss.types";

export interface DiscussChannelDocument extends Document {
  channelCode: string;
  name: string;
  slug: string;
  channelType: DiscussChannelType;
  topic: string;
  linkedProjectId: Types.ObjectId | null;
  memberIds: Types.ObjectId[];
  messageCount: number;
  lastMessageAt: Date | null;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DiscussChannelSchema = new Schema<DiscussChannelDocument>(
  {
    channelCode: {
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
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    channelType: {
      type: String,
      enum: CHANNEL_TYPES,
      default: "public",
      required: true,
      index: true,
    },
    topic: {
      type: String,
      trim: true,
      default: "",
      maxlength: 240,
    },
    linkedProjectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      default: null,
    },
    memberIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "Employee" }],
      default: [],
    },
    messageCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastMessageAt: {
      type: Date,
      default: null,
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

export const DiscussChannelModel: Model<DiscussChannelDocument> =
  mongoose.models.DiscussChannel ||
  mongoose.model<DiscussChannelDocument>("DiscussChannel", DiscussChannelSchema);

export interface DiscussMessageDocument extends Document {
  channelId: Types.ObjectId;
  authorId: Types.ObjectId;
  body: string;
  isPinned: boolean;
  refModule: DiscussRefModule;
  refCode: string | null;
  refLabel: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const DiscussMessageSchema = new Schema<DiscussMessageDocument>(
  {
    channelId: {
      type: Schema.Types.ObjectId,
      ref: "DiscussChannel",
      required: true,
      index: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    refModule: {
      type: String,
      enum: REF_MODULES,
      default: "none",
    },
    refCode: {
      type: String,
      trim: true,
      default: null,
    },
    refLabel: {
      type: String,
      trim: true,
      default: null,
    },
  },
  { timestamps: true }
);

DiscussMessageSchema.index({ channelId: 1, createdAt: 1 });

export const DiscussMessageModel: Model<DiscussMessageDocument> =
  mongoose.models.DiscussMessage ||
  mongoose.model<DiscussMessageDocument>("DiscussMessage", DiscussMessageSchema);
