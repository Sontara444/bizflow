import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { CustomerModel } from "@/modules/crm/customer.model";
import { ErpDocumentModel } from "@/modules/documents/document.model";
import type {
  CreateDocumentInput,
  UpdateDocumentInput,
} from "@/modules/documents/document.schema";
import type {
  DocumentFolder,
  ErpDocumentDTO,
  ErpDocumentStatus,
  ErpDocumentType,
} from "@/modules/documents/document.types";
import { ProjectModel } from "@/modules/projects/project.model";

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

interface PopulatedProjectRef {
  _id: mongoose.Types.ObjectId;
  projectCode: string;
  name: string;
}

interface PopulatedCustomerRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

function normalizeTags(raw: string[] | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const tag of raw) {
    const clean = tag.trim();
    if (clean) seen.add(clean);
  }
  return Array.from(seen).slice(0, 10);
}

function mapDocument(doc: {
  _id: mongoose.Types.ObjectId;
  docCode: string;
  title: string;
  folder: DocumentFolder;
  docType: ErpDocumentType;
  status: ErpDocumentStatus;
  tags: string[];
  ownerId: PopulatedEmployeeRef | null;
  projectId: PopulatedProjectRef | null;
  customerId: PopulatedCustomerRef | null;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  externalUrl: string;
  contentText: string;
  fileDataUrl?: string | null;
  createdAt: Date;
  updatedAt: Date;
}): ErpDocumentDTO {
  return {
    id: doc._id.toString(),
    docCode: doc.docCode,
    title: doc.title,
    folder: doc.folder,
    docType: doc.docType,
    status: doc.status,
    tags: doc.tags ?? [],
    ownerId: doc.ownerId?._id.toString() ?? "",
    ownerName: doc.ownerId?.name ?? "Team Member",
    projectId: doc.projectId?._id.toString() ?? null,
    projectCode: doc.projectId?.projectCode ?? null,
    projectName: doc.projectId?.name ?? null,
    customerId: doc.customerId?._id.toString() ?? null,
    customerName: doc.customerId?.name ?? null,
    fileName: doc.fileName || `${doc.docCode.toLowerCase()}.txt`,
    mimeType: doc.mimeType || "text/plain",
    fileSizeBytes: doc.fileSizeBytes ?? 0,
    externalUrl: doc.externalUrl ?? "",
    contentText: doc.contentText ?? "",
    hasFileData: Boolean(doc.fileDataUrl),
    fileDataUrl: doc.fileDataUrl ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function fetchPopulatedDocument(id: string | mongoose.Types.ObjectId) {
  const doc = await ErpDocumentModel.findById(id)
    .populate("ownerId", "name")
    .populate("projectId", "projectCode name")
    .populate("customerId", "name")
    .lean();

  if (!doc) {
    throw new ServiceError("Document not found", 404);
  }

  return mapDocument(doc as unknown as Parameters<typeof mapDocument>[0]);
}

/**
 * Lists all ERP vault documents ordered by newest first.
 */
export async function listDocuments(): Promise<ErpDocumentDTO[]> {
  await connectToDatabase();

  const docs = await ErpDocumentModel.find()
    .populate("ownerId", "name")
    .populate("projectId", "projectCode name")
    .populate("customerId", "name")
    .sort({ createdAt: -1 })
    .lean();

  return docs.map((doc) =>
    mapDocument(doc as unknown as Parameters<typeof mapDocument>[0])
  );
}

/**
 * Creates a document record linked optionally to a Project or Customer.
 */
export async function createDocument(
  input: CreateDocumentInput,
  actorId: string
): Promise<ErpDocumentDTO> {
  await connectToDatabase();

  if (input.projectId) {
    const project = await ProjectModel.findById(input.projectId)
      .select("_id")
      .lean();
    if (!project) {
      throw new ServiceError("Linked project not found", 404);
    }
  }

  if (input.customerId) {
    const customer = await CustomerModel.findById(input.customerId)
      .select("_id")
      .lean();
    if (!customer) {
      throw new ServiceError("Linked customer not found", 404);
    }
  }

  if (input.fileDataUrl && !input.fileDataUrl.startsWith("data:")) {
    throw new ServiceError("Invalid uploaded file payload", 400);
  }

  const seq = await getNextSequence("erp_document");
  const docCode = formatDocumentNumber("DOC", seq);
  const contentText = input.contentText ?? "";
  const computedBytes =
    input.fileSizeBytes ??
    (contentText ? Buffer.byteLength(contentText, "utf8") : 0);

  const created = await ErpDocumentModel.create({
    docCode,
    title: input.title,
    folder: input.folder,
    docType: input.docType,
    status: input.status ?? "inbox",
    tags: normalizeTags(input.tags),
    ownerId: actorId,
    projectId: input.projectId ?? null,
    customerId: input.customerId ?? null,
    fileName: input.fileName || `${docCode.toLowerCase()}.txt`,
    mimeType: input.mimeType || "text/plain",
    fileSizeBytes: computedBytes,
    externalUrl: input.externalUrl ?? "",
    contentText,
    fileDataUrl: input.fileDataUrl ?? null,
  });

  return fetchPopulatedDocument(created._id);
}

/**
 * Updates folder routing, tags, status (inbox -> verified -> archived), or content.
 */
export async function updateDocument(
  id: string,
  input: UpdateDocumentInput
): Promise<ErpDocumentDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid document ID", 400);
  }

  const existing = await ErpDocumentModel.findById(id);
  if (!existing) {
    throw new ServiceError("Document not found", 404);
  }

  if (input.projectId !== undefined) {
    if (input.projectId === null) {
      existing.projectId = null;
    } else {
      const prj = await ProjectModel.findById(input.projectId)
        .select("_id")
        .lean();
      if (!prj) {
        throw new ServiceError("Linked project not found", 404);
      }
      existing.projectId = new mongoose.Types.ObjectId(input.projectId);
    }
  }

  if (input.customerId !== undefined) {
    if (input.customerId === null) {
      existing.customerId = null;
    } else {
      const cust = await CustomerModel.findById(input.customerId)
        .select("_id")
        .lean();
      if (!cust) {
        throw new ServiceError("Linked customer not found", 404);
      }
      existing.customerId = new mongoose.Types.ObjectId(input.customerId);
    }
  }

  if (input.title !== undefined) existing.title = input.title;
  if (input.folder !== undefined) existing.folder = input.folder;
  if (input.docType !== undefined) existing.docType = input.docType;
  if (input.status !== undefined) existing.status = input.status;
  if (input.tags !== undefined) existing.tags = normalizeTags(input.tags);
  if (input.externalUrl !== undefined) existing.externalUrl = input.externalUrl;
  if (input.contentText !== undefined) {
    existing.contentText = input.contentText;
    if (!existing.fileDataUrl) {
      existing.fileSizeBytes = Buffer.byteLength(input.contentText, "utf8");
    }
  }

  await existing.save();
  return fetchPopulatedDocument(existing._id);
}

/**
 * Permanently deletes a document record from MongoDB.
 */
export async function deleteDocument(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid document ID", 400);
  }

  const deleted = await ErpDocumentModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new ServiceError("Document not found", 404);
  }
}
