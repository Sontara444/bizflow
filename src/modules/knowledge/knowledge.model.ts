import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  ARTICLE_STATUSES,
  KNOWLEDGE_SPACES,
  type ArticleStatus,
  type KnowledgeSpace,
} from "@/modules/knowledge/knowledge.types";

export interface KnowledgeArticleDocument extends Document {
  articleCode: string;
  title: string;
  space: KnowledgeSpace;
  status: ArticleStatus;
  parentArticleId: Types.ObjectId | null;
  contentMarkdown: string;
  tags: string[];
  isPinned: boolean;
  authorId: Types.ObjectId;
  lastEditedById: Types.ObjectId;
  linkedProjectId: Types.ObjectId | null;
  linkedDocumentId: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const KnowledgeArticleSchema = new Schema<KnowledgeArticleDocument>(
  {
    articleCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 180,
    },
    space: {
      type: String,
      enum: KNOWLEDGE_SPACES,
      default: "operations",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ARTICLE_STATUSES,
      default: "published",
      required: true,
      index: true,
    },
    parentArticleId: {
      type: Schema.Types.ObjectId,
      ref: "KnowledgeArticle",
      default: null,
      index: true,
    },
    contentMarkdown: {
      type: String,
      default: "",
      maxlength: 25000,
    },
    tags: {
      type: [String],
      default: [],
    },
    isPinned: {
      type: Boolean,
      default: false,
      index: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    lastEditedById: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    linkedProjectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      default: null,
    },
    linkedDocumentId: {
      type: Schema.Types.ObjectId,
      ref: "ErpDocument",
      default: null,
    },
  },
  { timestamps: true }
);

KnowledgeArticleSchema.index({ space: 1, isPinned: -1, updatedAt: -1 });

export const KnowledgeArticleModel: Model<KnowledgeArticleDocument> =
  mongoose.models.KnowledgeArticle ||
  mongoose.model<KnowledgeArticleDocument>(
    "KnowledgeArticle",
    KnowledgeArticleSchema
  );
