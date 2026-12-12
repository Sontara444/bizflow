import { z } from "zod";
import {
  DOCUMENT_FOLDERS,
  DOCUMENT_STATUSES,
  DOCUMENT_TYPES,
} from "@/modules/documents/document.types";

const objectIdPattern = /^[a-f\d]{24}$/i;

export const createDocumentSchema = z.object({
  title: z.string().trim().min(2, "Document title is required").max(160),
  folder: z.enum(DOCUMENT_FOLDERS).default("general"),
  docType: z.enum(DOCUMENT_TYPES).default("pdf"),
  status: z.enum(DOCUMENT_STATUSES).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  projectId: z
    .string()
    .regex(objectIdPattern, "Select a valid project")
    .nullable()
    .optional(),
  customerId: z
    .string()
    .regex(objectIdPattern, "Select a valid customer")
    .nullable()
    .optional(),
  fileName: z.string().trim().max(255).optional(),
  mimeType: z.string().trim().max(120).optional(),
  fileSizeBytes: z.coerce.number().int().min(0).max(1_500_000).optional(),
  externalUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (val) =>
        val === "" || val.startsWith("https://") || val.startsWith("http://"),
      "URL must start with http:// or https://"
    )
    .optional(),
  contentText: z.string().trim().max(12000).optional(),
  fileDataUrl: z
    .string()
    .max(1_600_000, "Uploaded file exceeds 1.1 MB limit")
    .nullable()
    .optional(),
});

export const updateDocumentSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  folder: z.enum(DOCUMENT_FOLDERS).optional(),
  docType: z.enum(DOCUMENT_TYPES).optional(),
  status: z.enum(DOCUMENT_STATUSES).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  projectId: z.string().regex(objectIdPattern).nullable().optional(),
  customerId: z.string().regex(objectIdPattern).nullable().optional(),
  externalUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (val) =>
        val === "" || val.startsWith("https://") || val.startsWith("http://"),
      "URL must start with http:// or https://"
    )
    .optional(),
  contentText: z.string().trim().max(12000).optional(),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
