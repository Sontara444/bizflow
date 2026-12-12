export const SIGN_CATEGORIES = [
  "nda",
  "sales_contract",
  "offer_letter",
  "vendor_msa",
  "general",
] as const;
export type SignCategory = (typeof SIGN_CATEGORIES)[number];

export const SIGN_CATEGORY_LABELS: Record<SignCategory, string> = {
  nda: "Non-Disclosure (NDA)",
  sales_contract: "Sales Contract",
  offer_letter: "HR Offer Letter",
  vendor_msa: "Vendor MSA",
  general: "General Agreement",
};

export const SIGN_STATUSES = [
  "draft",
  "sent",
  "signed",
  "declined",
  "cancelled",
] as const;
export type SignStatus = (typeof SIGN_STATUSES)[number];

export const SIGN_STATUS_LABELS: Record<SignStatus, string> = {
  draft: "Draft",
  sent: "Awaiting Signature",
  signed: "Signed",
  declined: "Declined",
  cancelled: "Cancelled",
};

export interface SignAuditEventDTO {
  event: string;
  actorName: string;
  timestamp: string;
}

export interface SignatureRequestDTO {
  id: string;
  requestCode: string;
  title: string;
  category: SignCategory;
  status: SignStatus;
  signerName: string;
  signerEmail: string;
  customerId: string | null;
  customerName: string | null;
  documentId: string | null;
  documentCode: string | null;
  documentTitle: string | null;
  termsText: string;
  expiresAt: string | null;
  signatureText: string;
  signatureImageUrl: string | null;
  signedAt: string | null;
  certificateHash: string | null;
  requesterName: string;
  auditLog: SignAuditEventDTO[];
  createdAt: string;
  updatedAt: string;
}
