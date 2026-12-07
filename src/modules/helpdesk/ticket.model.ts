import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STAGES,
  type TicketCategory,
  type TicketPriority,
  type TicketStage,
} from "@/modules/helpdesk/helpdesk.types";

export interface TicketCommentSubdocument {
  _id: Types.ObjectId;
  text: string;
  authorId: Types.ObjectId;
  createdAt: Date;
}

export interface SupportTicketDocument extends Document {
  ticketNumber: string;
  subject: string;
  description: string;
  stage: TicketStage;
  priority: TicketPriority;
  category: TicketCategory;
  customerId: Types.ObjectId | null;
  salesOrderId: Types.ObjectId | null;
  assigneeId: Types.ObjectId | null;
  slaDueAt: Date;
  resolvedAt: Date | null;
  comments: TicketCommentSubdocument[];
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TicketCommentSchema = new Schema<TicketCommentSubdocument>(
  {
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    authorId: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: true }
);

const SupportTicketSchema = new Schema<SupportTicketDocument>(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 180,
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 4000,
    },
    stage: {
      type: String,
      enum: TICKET_STAGES,
      default: "new",
      required: true,
      index: true,
    },
    priority: {
      type: String,
      enum: TICKET_PRIORITIES,
      default: "medium",
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: TICKET_CATEGORIES,
      default: "General",
      required: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
      index: true,
    },
    salesOrderId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrder",
      default: null,
    },
    assigneeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
      index: true,
    },
    slaDueAt: {
      type: Date,
      required: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    comments: {
      type: [TicketCommentSchema],
      default: [],
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
  },
  { timestamps: true }
);

SupportTicketSchema.index({ createdAt: -1 });

export const SupportTicketModel: Model<SupportTicketDocument> =
  mongoose.models.SupportTicket ||
  mongoose.model<SupportTicketDocument>("SupportTicket", SupportTicketSchema);
