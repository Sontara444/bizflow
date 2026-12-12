export const DOCUMENT_FOLDERS = [
  "finance",
  "hr",
  "projects",
  "sales",
  "operations",
  "general",
] as const;
export type DocumentFolder = (typeof DOCUMENT_FOLDERS)[number];

export const DOCUMENT_FOLDER_LABELS: Record<DocumentFolder, string> = {
  finance: "Finance & Tax",
  hr: "HR & Contracts",
  projects: "Projects & Specs",
  sales: "Sales & Proposals",
  operations: "Operations & SOPs",
  general: "General Vault",
};

export const DOCUMENT_TYPES = [
  "pdf",
  "spreadsheet",
  "contract",
  "receipt",
  "policy",
  "note",
] as const;
export type ErpDocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCUMENT_TYPE_LABELS: Record<ErpDocumentType, string> = {
  pdf: "PDF Document",
  spreadsheet: "Spreadsheet",
  contract: "Contract / MSA",
  receipt: "Receipt / Bill",
  policy: "Policy / Guide",
  note: "Text Note",
};

export const DOCUMENT_STATUSES = ["inbox", "verified", "archived"] as const;
export type ErpDocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const DOCUMENT_STATUS_LABELS: Record<ErpDocumentStatus, string> = {
  inbox: "Inbox (To Review)",
  verified: "Verified",
  archived: "Archived",
};

export interface ErpDocumentDTO {
  id: string;
  docCode: string;
  title: string;
  folder: DocumentFolder;
  docType: ErpDocumentType;
  status: ErpDocumentStatus;
  tags: string[];
  ownerId: string;
  ownerName: string;
  projectId: string | null;
  projectCode: string | null;
  projectName: string | null;
  customerId: string | null;
  customerName: string | null;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  externalUrl: string;
  contentText: string;
  hasFileData: boolean;
  fileDataUrl: string | null;
  createdAt: string;
  updatedAt: string;
}
