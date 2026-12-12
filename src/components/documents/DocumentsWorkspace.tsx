"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Inbox,
  LayoutGrid,
  Link2,
  List,
  Plus,
  Search,
  Shield,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { CustomerDTO } from "@/modules/crm/crm.types";
import {
  DOCUMENT_FOLDER_LABELS,
  DOCUMENT_FOLDERS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_TYPES,
  type DocumentFolder,
  type ErpDocumentDTO,
  type ErpDocumentStatus,
  type ErpDocumentType,
} from "@/modules/documents/document.types";
import type { WorkspaceUser } from "@/modules/employees/employee.types";
import type { ProjectDTO } from "@/modules/projects/project.types";

interface DocumentsWorkspaceProps {
  currentUser: WorkspaceUser;
  initialDocuments: ErpDocumentDTO[];
  projects: ProjectDTO[];
  customers: CustomerDTO[];
}

const STATUS_BADGE_STYLES: Record<ErpDocumentStatus, string> = {
  inbox: "border-amber-200 bg-amber-50 text-amber-800",
  verified: "border-emerald-200 bg-emerald-50 text-emerald-700",
  archived: "border-slate-200 bg-slate-100 text-slate-600",
};

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatDate(iso: string): string {
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? "-" : SHORT_DATE.format(dt);
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "Text / Link";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getTypeIcon(docType: ErpDocumentType) {
  if (docType === "spreadsheet") return FileSpreadsheet;
  return FileText;
}

export function DocumentsWorkspace({
  currentUser,
  initialDocuments,
  projects,
  customers,
}: DocumentsWorkspaceProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;

  const [documents, setDocuments] = useState<ErpDocumentDTO[]>(initialDocuments);
  const [selectedFolder, setSelectedFolder] = useState<"all" | DocumentFolder>(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState<"all" | ErpDocumentStatus>(
    "all"
  );
  const [typeFilter, setTypeFilter] = useState<"all" | ErpDocumentType>("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<ErpDocumentDTO | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formFolder, setFormFolder] = useState<DocumentFolder>("general");
  const [formDocType, setFormDocType] = useState<ErpDocumentType>("pdf");
  const [formTagsInput, setFormTagsInput] = useState("");
  const [formProjectId, setFormProjectId] = useState("");
  const [formCustomerId, setFormCustomerId] = useState("");
  const [formExternalUrl, setFormExternalUrl] = useState("");
  const [formContentText, setFormContentText] = useState("");
  const [formFileName, setFormFileName] = useState("");
  const [formMimeType, setFormMimeType] = useState("text/plain");
  const [formFileSizeBytes, setFormFileSizeBytes] = useState(0);
  const [formFileDataUrl, setFormFileDataUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  // Preview drawer/modal
  const [previewDoc, setPreviewDoc] = useState<ErpDocumentDTO | null>(null);

  const kpis = useMemo(() => {
    let inboxCount = 0;
    let verifiedCount = 0;
    let linkedCount = 0;
    let totalBytes = 0;
    const byFolder: Record<DocumentFolder, number> = {
      finance: 0,
      hr: 0,
      projects: 0,
      sales: 0,
      operations: 0,
      general: 0,
    };

    for (const doc of documents) {
      byFolder[doc.folder] = (byFolder[doc.folder] ?? 0) + 1;
      totalBytes += doc.fileSizeBytes;
      if (doc.status === "inbox") inboxCount += 1;
      if (doc.status === "verified") verifiedCount += 1;
      if (doc.projectId || doc.customerId) linkedCount += 1;
    }

    return {
      total: documents.length,
      inboxCount,
      verifiedCount,
      linkedCount,
      totalBytes,
      byFolder,
    };
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const query = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (selectedFolder !== "all" && doc.folder !== selectedFolder) {
        return false;
      }
      if (statusFilter !== "all" && doc.status !== statusFilter) {
        return false;
      }
      if (typeFilter !== "all" && doc.docType !== typeFilter) {
        return false;
      }
      if (!query) return true;
      return (
        doc.docCode.toLowerCase().includes(query) ||
        doc.title.toLowerCase().includes(query) ||
        doc.tags.some((t) => t.toLowerCase().includes(query)) ||
        (doc.projectName?.toLowerCase().includes(query) ?? false) ||
        (doc.customerName?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [documents, selectedFolder, statusFilter, typeFilter, search]);

  function openCreateModal() {
    if (!canEdit) {
      toast.error("Please sign in to upload or create documents.");
      return;
    }
    setEditingDoc(null);
    setFormTitle("");
    setFormFolder(selectedFolder !== "all" ? selectedFolder : "general");
    setFormDocType("pdf");
    setFormTagsInput("");
    setFormProjectId("");
    setFormCustomerId("");
    setFormExternalUrl("");
    setFormContentText("");
    setFormFileName("");
    setFormMimeType("text/plain");
    setFormFileSizeBytes(0);
    setFormFileDataUrl(null);
    setModalOpen(true);
  }

  function openEditModal(doc: ErpDocumentDTO) {
    if (!canEdit) {
      toast.error("Please sign in to edit documents.");
      return;
    }
    setEditingDoc(doc);
    setFormTitle(doc.title);
    setFormFolder(doc.folder);
    setFormDocType(doc.docType);
    setFormTagsInput(doc.tags.join(", "));
    setFormProjectId(doc.projectId ?? "");
    setFormCustomerId(doc.customerId ?? "");
    setFormExternalUrl(doc.externalUrl);
    setFormContentText(doc.contentText);
    setFormFileName(doc.fileName);
    setFormMimeType(doc.mimeType);
    setFormFileSizeBytes(doc.fileSizeBytes);
    setFormFileDataUrl(doc.fileDataUrl);
    setModalOpen(true);
  }

  function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_100_000) {
      toast.error("File size exceeds 1.1 MB limit for in-database vault storage.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      setFormFileDataUrl(result);
      setFormFileName(file.name);
      setFormMimeType(file.type || "application/octet-stream");
      setFormFileSizeBytes(file.size);
      if (!formTitle.trim()) {
        setFormTitle(file.name.replace(/\.[^/.]+$/, ""));
      }
      if (file.name.toLowerCase().endsWith(".csv") || file.name.toLowerCase().endsWith(".xlsx")) {
        setFormDocType("spreadsheet");
      } else if (file.type === "application/pdf") {
        setFormDocType("pdf");
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;

    const tags = formTagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);

    setSubmitting(true);
    try {
      if (editingDoc) {
        const res = await fetch(`/api/documents/${editingDoc.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle.trim(),
            folder: formFolder,
            docType: formDocType,
            tags,
            projectId: formProjectId || null,
            customerId: formCustomerId || null,
            externalUrl: formExternalUrl.trim(),
            contentText: formContentText.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to update document");
        }
        setDocuments((prev) =>
          prev.map((d) => (d.id === editingDoc.id ? data.document : d))
        );
        if (previewDoc?.id === editingDoc.id) {
          setPreviewDoc(data.document);
        }
        toast.success(`Updated ${data.document.docCode}`);
      } else {
        const res = await fetch("/api/documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle.trim(),
            folder: formFolder,
            docType: formDocType,
            tags,
            projectId: formProjectId || null,
            customerId: formCustomerId || null,
            fileName: formFileName || undefined,
            mimeType: formMimeType || undefined,
            fileSizeBytes: formFileSizeBytes || undefined,
            externalUrl: formExternalUrl.trim(),
            contentText: formContentText.trim(),
            fileDataUrl: formFileDataUrl,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to save document");
        }
        setDocuments((prev) => [data.document, ...prev]);
        toast.success(`Added ${data.document.docCode}`);
      }

      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save document"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusTransition(
    doc: ErpDocumentDTO,
    nextStatus: ErpDocumentStatus
  ) {
    if (!canEdit) return;
    setActionId(doc.id);
    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update document status");
      }
      setDocuments((prev) =>
        prev.map((d) => (d.id === doc.id ? data.document : d))
      );
      if (previewDoc?.id === doc.id) {
        setPreviewDoc(data.document);
      }
      toast.success(
        `${doc.docCode} marked as ${DOCUMENT_STATUS_LABELS[nextStatus]}`
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update status"
      );
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(doc: ErpDocumentDTO) {
    if (!canEdit) return;
    setActionId(doc.id);
    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete document");
      }
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      if (previewDoc?.id === doc.id) {
        setPreviewDoc(null);
      }
      toast.success(`Deleted ${doc.docCode}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete document"
      );
    } finally {
      setActionId(null);
    }
  }

  function handleDownload(doc: ErpDocumentDTO) {
    if (doc.fileDataUrl) {
      const link = document.createElement("a");
      link.href = doc.fileDataUrl;
      link.download = doc.fileName || `${doc.docCode}.bin`;
      link.click();
      return;
    }
    const text =
      doc.contentText ||
      `${doc.docCode} - ${doc.title}\nFolder: ${DOCUMENT_FOLDER_LABELS[doc.folder]}\nExternal URL: ${doc.externalUrl || "N/A"}`;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = doc.fileName.endsWith(".txt")
      ? doc.fileName
      : `${doc.docCode}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="bf-icon-badge flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#714B67]">
            <FolderOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Documents
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Centralized file vault to upload, route by department, tag, and link operational records.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          disabled={!canEdit}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5E3D55] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span>Upload / New File</span>
        </button>
      </div>

      {/* Guest Preview Notice */}
      {currentUser.isGuest && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#714B67]" />
            <span>
              Viewing Documents in <strong>Guest Preview</strong> mode. Sign in to upload, verify, route, or delete files.
            </span>
          </div>
          <Link
            href="/login"
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#714B67] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#5E3D55]"
          >
            Sign In
          </Link>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Files</span>
            <FolderOpen className="h-4 w-4 text-[#714B67]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.total}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {kpis.totalBytes > 0
              ? `${formatBytes(kpis.totalBytes)} indexed`
              : "Notes & references"}
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Inbox Review</span>
            <Inbox className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.inboxCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Awaiting verification
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Verified Files</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.verifiedCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Approved vault records
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Linked to ERP</span>
            <Link2 className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.linkedCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Connected to Projects or CRM
          </p>
        </div>
      </div>

      {/* Main Folder + Vault Layout */}
      <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
        {/* Folder & Status Sidebar */}
        <aside className="bf-card h-fit rounded-2xl p-4">
          <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Folders
          </h2>
          <div className="mt-2.5 space-y-1">
            <button
              type="button"
              onClick={() => setSelectedFolder("all")}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                selectedFolder === "all"
                  ? "bg-[#F5EFF3] font-semibold text-[#714B67]"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span>All Folders</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-600 shadow-2xs">
                {kpis.total}
              </span>
            </button>

            {DOCUMENT_FOLDERS.map((folder) => (
              <button
                key={folder}
                type="button"
                onClick={() => setSelectedFolder(folder)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                  selectedFolder === folder
                    ? "bg-[#F5EFF3] font-semibold text-[#714B67]"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="truncate">
                  {DOCUMENT_FOLDER_LABELS[folder]}
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-600 shadow-2xs">
                  {kpis.byFolder[folder] ?? 0}
                </span>
              </button>
            ))}
          </div>

          <h2 className="mt-5 text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Workflow Status
          </h2>
          <div className="mt-2.5 space-y-1">
            {(
              [
                { key: "all", label: "All Statuses" },
                { key: "inbox", label: "Inbox (To Review)" },
                { key: "verified", label: "Verified" },
                { key: "archived", label: "Archived" },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setStatusFilter(item.key)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === item.key
                    ? "bg-[#714B67] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* Document Browser */}
        <section className="bf-card rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search DOC code, title, tags, project..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as "all" | ErpDocumentType)
                }
                aria-label="Filter by document type"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-[#714B67]"
              >
                <option value="all">All File Types</option>
                {DOCUMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {DOCUMENT_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                  viewMode === "grid"
                    ? "bg-white text-[#714B67] shadow-2xs"
                    : "text-slate-600"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                  viewMode === "list"
                    ? "bg-white text-[#714B67] shadow-2xs"
                    : "text-slate-600"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>List</span>
              </button>
            </div>
          </div>

          {filteredDocuments.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 py-12 text-center text-sm text-slate-500">
              No documents match the current folder or filter criteria.
            </div>
          ) : viewMode === "grid" ? (
            <div className="mt-4 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredDocuments.map((doc) => {
                const TypeIcon = getTypeIcon(doc.docType);
                return (
                  <article
                    key={doc.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs transition-colors hover:border-[#714B67]/35"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F5EFF3] text-[#714B67]">
                            <TypeIcon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-mono text-[11px] font-semibold text-[#714B67]">
                              {doc.docCode}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {DOCUMENT_FOLDER_LABELS[doc.folder]}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            STATUS_BADGE_STYLES[doc.status]
                          }`}
                        >
                          {doc.status}
                        </span>
                      </div>

                      <h3 className="mt-3 line-clamp-1 text-sm font-semibold text-slate-900">
                        {doc.title}
                      </h3>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {doc.fileName} &middot; {formatBytes(doc.fileSizeBytes)}
                      </p>

                      {(doc.projectCode || doc.customerName) && (
                        <p className="mt-2 truncate text-xs text-sky-700">
                          {doc.projectCode
                            ? `Project: ${doc.projectCode}`
                            : `Customer: ${doc.customerName}`}
                        </p>
                      )}

                      {doc.tags.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {doc.tags.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600"
                            >
                              <Tag className="h-2.5 w-2.5" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5">
                      <span className="text-[11px] text-slate-400">
                        {formatDate(doc.createdAt)}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          title="Preview document"
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#714B67]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(doc)}
                          title="Download"
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#714B67]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        {canEdit && doc.status === "inbox" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleStatusTransition(doc, "verified")
                            }
                            disabled={actionId === doc.id}
                            title="Verify document"
                            className="rounded bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            Verify
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(doc)}
                          disabled={!canEdit || actionId === doc.id}
                          title="Edit"
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#714B67] disabled:opacity-40"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(doc)}
                          disabled={!canEdit || actionId === doc.id}
                          title="Delete"
                          className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Code</th>
                    <th className="py-2.5 pr-3">Document</th>
                    <th className="py-2.5 pr-3">Folder</th>
                    <th className="py-2.5 pr-3">ERP Link</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDocuments.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#714B67]">
                        {doc.docCode}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-900">{doc.title}</p>
                        <p className="text-xs text-slate-500">
                          {doc.fileName} &middot; {formatBytes(doc.fileSizeBytes)}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {DOCUMENT_FOLDER_LABELS[doc.folder]}
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-600">
                        {doc.projectCode
                          ? `${doc.projectCode} - ${doc.projectName}`
                          : doc.customerName || "-"}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                            STATUS_BADGE_STYLES[doc.status]
                          }`}
                        >
                          {DOCUMENT_STATUS_LABELS[doc.status]}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            title="Preview"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#714B67]"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(doc)}
                            title="Download"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#714B67]"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          {canEdit && doc.status !== "verified" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusTransition(doc, "verified")
                              }
                              disabled={actionId === doc.id}
                              className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              Verify
                            </button>
                          )}
                          {canEdit && doc.status !== "archived" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusTransition(doc, "archived")
                              }
                              disabled={actionId === doc.id}
                              title="Archive"
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(doc)}
                            disabled={!canEdit}
                            title="Edit"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#714B67] disabled:opacity-40"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(doc)}
                            disabled={!canEdit}
                            title="Delete"
                            className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Upload / Edit Modal */}
      {modalOpen && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="doc-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2
                id="doc-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {editingDoc
                  ? `Edit ${editingDoc.docCode}`
                  : "Upload or Create Document"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {!editingDoc && (
                <div className="rounded-xl border border-dashed border-[#714B67]/30 bg-[#F5EFF3]/40 p-3">
                  <label className="flex cursor-pointer items-center gap-3 text-xs font-medium text-slate-700">
                    <Upload className="h-4 w-4 shrink-0 text-[#714B67]" />
                    <div className="flex-1">
                      <span className="font-semibold text-[#714B67]">
                        Attach a file from your device
                      </span>{" "}
                      (PDF, CSV, PNG, TXT up to 1.1 MB) or fill details below.
                      {formFileName && (
                        <p className="mt-1 text-emerald-700">
                          Selected: {formFileName} ({formatBytes(formFileSizeBytes)})
                        </p>
                      )}
                    </div>
                    <input
                      type="file"
                      onChange={handleFileSelect}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Document Title *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., Q4 Vendor Compliance Certificate"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Folder
                  </label>
                  <select
                    value={formFolder}
                    onChange={(e) =>
                      setFormFolder(e.target.value as DocumentFolder)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    {DOCUMENT_FOLDERS.map((f) => (
                      <option key={f} value={f}>
                        {DOCUMENT_FOLDER_LABELS[f]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Document Type
                  </label>
                  <select
                    value={formDocType}
                    onChange={(e) =>
                      setFormDocType(e.target.value as ErpDocumentType)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    {DOCUMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {DOCUMENT_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Link to Project (Optional)
                  </label>
                  <select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="">None</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectCode} - {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Link to Customer (Optional)
                  </label>
                  <select
                    value={formCustomerId}
                    onChange={(e) => setFormCustomerId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="">None</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={formTagsInput}
                    onChange={(e) => setFormTagsInput(e.target.value)}
                    placeholder="tax, 2026, urgent"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    External Link (Optional)
                  </label>
                  <input
                    type="url"
                    value={formExternalUrl}
                    onChange={(e) => setFormExternalUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Document Notes / Text Content
                </label>
                <textarea
                  rows={4}
                  maxLength={12000}
                  value={formContentText}
                  onChange={(e) => setFormContentText(e.target.value)}
                  placeholder="Write document notes, summary, or plain-text record content..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  {submitting
                    ? "Saving..."
                    : editingDoc
                      ? "Save Changes"
                      : "Save Document"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-[#714B67]">
                  {previewDoc.docCode} &middot;{" "}
                  {DOCUMENT_FOLDER_LABELS[previewDoc.folder]}
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                  {previewDoc.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close preview"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-medium ${
                    STATUS_BADGE_STYLES[previewDoc.status]
                  }`}
                >
                  {DOCUMENT_STATUS_LABELS[previewDoc.status]}
                </span>
                <span>Owner: {previewDoc.ownerName}</span>
                <span>&middot;</span>
                <span>{formatBytes(previewDoc.fileSizeBytes)}</span>
                {previewDoc.projectCode && (
                  <>
                    <span>&middot;</span>
                    <span className="text-sky-700">
                      Project {previewDoc.projectCode}
                    </span>
                  </>
                )}
              </div>

              {previewDoc.fileDataUrl &&
                previewDoc.mimeType.startsWith("image/") && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewDoc.fileDataUrl}
                      alt={previewDoc.title}
                      className="mx-auto max-h-80 rounded object-contain"
                    />
                  </div>
                )}

              {previewDoc.contentText && (
                <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4 whitespace-pre-wrap text-slate-700">
                  {previewDoc.contentText}
                </div>
              )}

              {previewDoc.externalUrl && (
                <a
                  href={previewDoc.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#714B67] hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open External Reference ({previewDoc.externalUrl})</span>
                </a>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => handleDownload(previewDoc)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download File</span>
                </button>
                {canEdit && previewDoc.status !== "verified" && (
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusTransition(previewDoc, "verified")
                    }
                    className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Mark Verified
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
