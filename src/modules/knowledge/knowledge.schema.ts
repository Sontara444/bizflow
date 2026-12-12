import { z } from "zod";
import {
  ARTICLE_STATUSES,
  KNOWLEDGE_SPACES,
} from "@/modules/knowledge/knowledge.types";

const objectIdPattern = /^[a-f\d]{24}$/i;

export const createArticleSchema = z.object({
  title: z.string().trim().min(2, "Article title is required").max(180),
  space: z.enum(KNOWLEDGE_SPACES).default("operations"),
  status: z.enum(ARTICLE_STATUSES).default("published"),
  parentArticleId: z
    .string()
    .regex(objectIdPattern, "Invalid parent article")
    .nullable()
    .optional(),
  contentMarkdown: z.string().max(25000).default(""),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  isPinned: z.boolean().optional(),
  linkedProjectId: z
    .string()
    .regex(objectIdPattern, "Invalid linked project")
    .nullable()
    .optional(),
  linkedDocumentId: z
    .string()
    .regex(objectIdPattern, "Invalid linked document")
    .nullable()
    .optional(),
});

export const updateArticleSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  space: z.enum(KNOWLEDGE_SPACES).optional(),
  status: z.enum(ARTICLE_STATUSES).optional(),
  parentArticleId: z.string().regex(objectIdPattern).nullable().optional(),
  contentMarkdown: z.string().max(25000).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  isPinned: z.boolean().optional(),
  linkedProjectId: z.string().regex(objectIdPattern).nullable().optional(),
  linkedDocumentId: z.string().regex(objectIdPattern).nullable().optional(),
});

export type CreateArticleInput = z.infer<typeof createArticleSchema>;
export type UpdateArticleInput = z.infer<typeof updateArticleSchema>;
