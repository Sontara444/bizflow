import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  AI_FOCUS_DOMAINS,
  type AiCitationLink,
  type AiFocusDomain,
} from "@/modules/ai/ai.types";

export interface AiMessageSubdocument {
  role: "user" | "assistant";
  content: string;
  citedLinks: AiCitationLink[];
  createdAt: Date;
}

export interface AiSessionDocument extends Document {
  sessionCode: string;
  title: string;
  domain: AiFocusDomain;
  engineMode: "live_query" | "gemini_api";
  messages: AiMessageSubdocument[];
  ownerId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AiCitationSchema = new Schema<AiCitationLink>(
  {
    label: { type: String, required: true },
    href: { type: String, required: true },
  },
  { _id: false }
);

const AiMessageSchema = new Schema<AiMessageSubdocument>(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true, maxlength: 15000 },
    citedLinks: { type: [AiCitationSchema], default: [] },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false }
);

const AiSessionSchema = new Schema<AiSessionDocument>(
  {
    sessionCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    domain: {
      type: String,
      enum: AI_FOCUS_DOMAINS,
      default: "executive",
      required: true,
    },
    engineMode: {
      type: String,
      enum: ["live_query", "gemini_api"],
      default: "live_query",
      required: true,
    },
    messages: {
      type: [AiMessageSchema],
      default: [],
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

AiSessionSchema.index({ updatedAt: -1 });

export const AiSessionModel: Model<AiSessionDocument> =
  mongoose.models.AiSession ||
  mongoose.model<AiSessionDocument>("AiSession", AiSessionSchema);
