import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { CustomerModel } from "@/modules/crm/customer.model";
import { ErpDocumentModel } from "@/modules/documents/document.model";
import {
  SignatureRequestModel,
  type SignAuditSubdocument,
} from "@/modules/sign/sign.model";
import type {
  CompleteSignatureInput,
  CreateSignatureRequestInput,
  UpdateSignatureRequestInput,
} from "@/modules/sign/sign.schema";
import type {
  SignatureRequestDTO,
  SignCategory,
  SignStatus,
} from "@/modules/sign/sign.types";

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

interface PopulatedCustomerRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

interface PopulatedDocumentRef {
  _id: mongoose.Types.ObjectId;
  docCode: string;
  title: string;
}

function parseOptionalDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new ServiceError("Invalid expiration date", 400);
  }
  return parsed;
}

function mapSignatureRequest(doc: {
  _id: mongoose.Types.ObjectId;
  requestCode: string;
  title: string;
  category: SignCategory;
  status: SignStatus;
  signerName: string;
  signerEmail: string;
  customerId: PopulatedCustomerRef | null;
  documentId: PopulatedDocumentRef | null;
  termsText: string;
  expiresAt: Date | null;
  signatureText: string;
  signatureImageUrl: string | null;
  signedAt: Date | null;
  certificateHash: string | null;
  requesterId: PopulatedEmployeeRef | null;
  auditLog: SignAuditSubdocument[];
  createdAt: Date;
  updatedAt: Date;
}): SignatureRequestDTO {
  return {
    id: doc._id.toString(),
    requestCode: doc.requestCode,
    title: doc.title,
    category: doc.category,
    status: doc.status,
    signerName: doc.signerName,
    signerEmail: doc.signerEmail,
    customerId: doc.customerId?._id.toString() ?? null,
    customerName: doc.customerId?.name ?? null,
    documentId: doc.documentId?._id.toString() ?? null,
    documentCode: doc.documentId?.docCode ?? null,
    documentTitle: doc.documentId?.title ?? null,
    termsText: doc.termsText,
    expiresAt: doc.expiresAt ? doc.expiresAt.toISOString() : null,
    signatureText: doc.signatureText ?? "",
    signatureImageUrl: doc.signatureImageUrl ?? null,
    signedAt: doc.signedAt ? doc.signedAt.toISOString() : null,
    certificateHash: doc.certificateHash ?? null,
    requesterName: doc.requesterId?.name ?? "Team Member",
    auditLog: (doc.auditLog ?? []).map((entry) => ({
      event: entry.event,
      actorName: entry.actorName,
      timestamp: new Date(entry.timestamp).toISOString(),
    })),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function fetchPopulatedRequest(id: string | mongoose.Types.ObjectId) {
  const doc = await SignatureRequestModel.findById(id)
    .populate("customerId", "name")
    .populate("documentId", "docCode title")
    .populate("requesterId", "name")
    .lean();

  if (!doc) {
    throw new ServiceError("Signature request not found", 404);
  }

  return mapSignatureRequest(
    doc as unknown as Parameters<typeof mapSignatureRequest>[0]
  );
}

/**
 * Lists all signature envelopes ordered by newest first.
 */
export async function listSignatureRequests(): Promise<SignatureRequestDTO[]> {
  await connectToDatabase();

  const docs = await SignatureRequestModel.find()
    .populate("customerId", "name")
    .populate("documentId", "docCode title")
    .populate("requesterId", "name")
    .sort({ createdAt: -1 })
    .lean();

  return docs.map((doc) =>
    mapSignatureRequest(
      doc as unknown as Parameters<typeof mapSignatureRequest>[0]
    )
  );
}

/**
 * Creates a signature request linked optionally to a Customer or Vault Document.
 */
export async function createSignatureRequest(
  input: CreateSignatureRequestInput,
  actorId: string,
  actorName: string
): Promise<SignatureRequestDTO> {
  await connectToDatabase();

  if (input.customerId) {
    const cust = await CustomerModel.findById(input.customerId)
      .select("_id")
      .lean();
    if (!cust) {
      throw new ServiceError("Linked customer not found", 404);
    }
  }
  if (input.documentId) {
    const doc = await ErpDocumentModel.findById(input.documentId)
      .select("_id")
      .lean();
    if (!doc) {
      throw new ServiceError("Linked vault document not found", 404);
    }
  }

  const seq = await getNextSequence("sign_request");
  const requestCode = formatDocumentNumber("SIG", seq);
  const now = new Date();

  const auditLog: SignAuditSubdocument[] = [
    {
      event:
        input.status === "sent"
          ? `Envelope created & sent to ${input.signerEmail}`
          : "Draft envelope created",
      actorName,
      timestamp: now,
    },
  ];

  const created = await SignatureRequestModel.create({
    requestCode,
    title: input.title,
    category: input.category,
    status: input.status,
    signerName: input.signerName,
    signerEmail: input.signerEmail,
    customerId: input.customerId ?? null,
    documentId: input.documentId ?? null,
    termsText: input.termsText,
    expiresAt: parseOptionalDate(input.expiresAt),
    requesterId: actorId,
    auditLog,
  });

  return fetchPopulatedRequest(created._id);
}

/**
 * Updates metadata or sends/cancels a signature request (signed envelopes are immutable).
 */
export async function updateSignatureRequest(
  id: string,
  input: UpdateSignatureRequestInput,
  actorName: string
): Promise<SignatureRequestDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid signature request ID", 400);
  }

  const existing = await SignatureRequestModel.findById(id);
  if (!existing) {
    throw new ServiceError("Signature request not found", 404);
  }

  if (existing.status === "signed") {
    throw new ServiceError(
      "Signed agreements are immutable and cannot be modified",
      400
    );
  }

  if (input.title !== undefined) existing.title = input.title;
  if (input.category !== undefined) existing.category = input.category;
  if (input.signerName !== undefined) existing.signerName = input.signerName;
  if (input.signerEmail !== undefined) existing.signerEmail = input.signerEmail;
  if (input.termsText !== undefined) existing.termsText = input.termsText;
  if (input.expiresAt !== undefined) {
    existing.expiresAt = parseOptionalDate(input.expiresAt);
  }

  if (input.status !== undefined && input.status !== existing.status) {
    existing.status = input.status;
    existing.auditLog.push({
      event: `Status changed to ${input.status}`,
      actorName,
      timestamp: new Date(),
    });
  }

  await existing.save();
  return fetchPopulatedRequest(existing._id);
}

/**
 * Executes electronic signing or declining on a signature request with tamper-evident SHA-256 hash.
 */
export async function completeSignatureRequest(
  id: string,
  input: CompleteSignatureInput,
  actorName: string
): Promise<SignatureRequestDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid signature request ID", 400);
  }

  const existing = await SignatureRequestModel.findById(id);
  if (!existing) {
    throw new ServiceError("Signature request not found", 404);
  }

  if (existing.status === "signed" || existing.status === "cancelled") {
    throw new ServiceError(
      `Envelope is already ${existing.status} and cannot be finalized again`,
      400
    );
  }

  const now = new Date();

  if (input.action === "decline") {
    existing.status = "declined";
    existing.auditLog.push({
      event: input.reason
        ? `Declined by signer: ${input.reason}`
        : "Declined by signer",
      actorName,
      timestamp: now,
    });
    await existing.save();
    return fetchPopulatedRequest(existing._id);
  }

  const sigName = input.signatureText?.trim() || existing.signerName;
  if (
    input.signatureImageUrl &&
    !input.signatureImageUrl.startsWith("data:image/")
  ) {
    throw new ServiceError("Invalid drawn signature payload", 400);
  }

  const certificateHash = createHash("sha256")
    .update(
      `${existing.requestCode}|${existing.signerEmail}|${sigName}|${existing.termsText}|${now.toISOString()}`
    )
    .digest("hex")
    .slice(0, 24)
    .toUpperCase();

  existing.status = "signed";
  existing.signatureText = sigName;
  existing.signatureImageUrl = input.signatureImageUrl ?? null;
  existing.signedAt = now;
  existing.certificateHash = `BF-${certificateHash}`;
  existing.auditLog.push({
    event: `Electronically signed by ${sigName} (Cert ${existing.certificateHash})`,
    actorName,
    timestamp: now,
  });

  await existing.save();

  // If linked to a Vault Document, tag it cleanly as Signed & Verified
  if (existing.documentId) {
    await ErpDocumentModel.updateOne(
      { _id: existing.documentId },
      { $addToSet: { tags: "Signed" }, $set: { status: "verified" } }
    );
  }

  return fetchPopulatedRequest(existing._id);
}

/**
 * Deletes a draft or unsigned signature envelope (signed records can also be removed in cleanup).
 */
export async function deleteSignatureRequest(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid signature request ID", 400);
  }

  const deleted = await SignatureRequestModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new ServiceError("Signature request not found", 404);
  }
}
