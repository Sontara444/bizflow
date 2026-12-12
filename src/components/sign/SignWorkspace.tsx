"use client";

import { useMemo, useRef, useState, type FormEvent, type PointerEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileSignature,
  FileText,
  PenTool,
  Plus,
  RotateCcw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { CustomerDTO } from "@/modules/crm/crm.types";
import type { ErpDocumentDTO } from "@/modules/documents/document.types";
import type { WorkspaceUser } from "@/modules/employees/employee.types";
import {
  SIGN_CATEGORIES,
  SIGN_CATEGORY_LABELS,
  SIGN_STATUS_LABELS,
  type SignatureRequestDTO,
  type SignCategory,
  type SignStatus,
} from "@/modules/sign/sign.types";

interface SignWorkspaceProps {
  currentUser: WorkspaceUser;
  initialRequests: SignatureRequestDTO[];
  customers: CustomerDTO[];
  documents: ErpDocumentDTO[];
}

const STATUS_BADGE_STYLES: Record<SignStatus, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  sent: "border-amber-200 bg-amber-50 text-amber-800",
  signed: "border-emerald-200 bg-emerald-50 text-emerald-700",
  declined: "border-rose-200 bg-rose-50 text-rose-700",
  cancelled: "border-slate-200 bg-slate-100 text-slate-400",
};

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? "-" : SHORT_DATE.format(dt);
}

export function SignWorkspace({
  currentUser,
  initialRequests,
  customers,
  documents,
}: SignWorkspaceProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;

  const [requests, setRequests] =
    useState<SignatureRequestDTO[]>(initialRequests);
  const [statusFilter, setStatusFilter] = useState<"all" | SignStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | SignCategory>(
    "all"
  );
  const [search, setSearch] = useState("");

  // Create envelope modal
  const [createOpen, setCreateOpen] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formCategory, setFormCategory] =
    useState<SignCategory>("sales_contract");
  const [formStatus, setFormStatus] = useState<"draft" | "sent">("sent");
  const [formSignerName, setFormSignerName] = useState("");
  const [formSignerEmail, setFormSignerEmail] = useState("");
  const [formCustomerId, setFormCustomerId] = useState("");
  const [formDocumentId, setFormDocumentId] = useState("");
  const [formExpiresAt, setFormExpiresAt] = useState("");
  const [formTermsText, setFormTermsText] = useState(
    "By signing below, both parties agree to the commercial scope, payment schedule, and confidentiality terms set forth in BizFlow ERP."
  );
  const [submitting, setSubmitting] = useState(false);

  // Signing Ceremony Modal
  const [signingTarget, setSigningTarget] =
    useState<SignatureRequestDTO | null>(null);
  const [sigMode, setSigMode] = useState<"draw" | "type">("draw");
  const [typedSignature, setTypedSignature] = useState("");
  const [consentChecked, setConsentChecked] = useState(false);
  const [hasDrawnInk, setHasDrawnInk] = useState(false);
  const [completing, setCompleting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  // Certificate / Detail Inspector
  const [detailTarget, setDetailTarget] =
    useState<SignatureRequestDTO | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const kpis = useMemo(() => {
    let awaiting = 0;
    let signed = 0;
    let declined = 0;
    let linkedVault = 0;

    for (const r of requests) {
      if (r.status === "sent") awaiting += 1;
      if (r.status === "signed") signed += 1;
      if (r.status === "declined") declined += 1;
      if (r.documentId) linkedVault += 1;
    }

    return {
      total: requests.length,
      awaiting,
      signed,
      declined,
      linkedVault,
    };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (categoryFilter !== "all" && r.category !== categoryFilter) {
        return false;
      }
      if (!query) return true;
      return (
        r.requestCode.toLowerCase().includes(query) ||
        r.title.toLowerCase().includes(query) ||
        r.signerName.toLowerCase().includes(query) ||
        r.signerEmail.toLowerCase().includes(query) ||
        (r.certificateHash?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [requests, statusFilter, categoryFilter, search]);

  function openCreateModal() {
    if (!canEdit) {
      toast.error("Please sign in to create signature envelopes.");
      return;
    }
    setFormTitle("");
    setFormCategory("sales_contract");
    setFormStatus("sent");
    setFormSignerName("");
    setFormSignerEmail("");
    setFormCustomerId("");
    setFormDocumentId("");
    setFormExpiresAt("");
    setFormTermsText(
      "By signing below, both parties agree to the commercial scope, payment schedule, and confidentiality terms set forth in BizFlow ERP."
    );
    setCreateOpen(true);
  }

  function handleCustomerPreset(customerId: string) {
    setFormCustomerId(customerId);
    const match = customers.find((c) => c.id === customerId);
    if (match) {
      if (!formSignerName.trim()) setFormSignerName(match.name);
      if (!formSignerEmail.trim() && match.email) {
        setFormSignerEmail(match.email);
      }
    }
  }

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formTitle.trim(),
          category: formCategory,
          status: formStatus,
          signerName: formSignerName.trim(),
          signerEmail: formSignerEmail.trim(),
          customerId: formCustomerId || null,
          documentId: formDocumentId || null,
          expiresAt: formExpiresAt || null,
          termsText: formTermsText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create signature envelope");
      }
      setRequests((prev) => [data.request, ...prev]);
      toast.success(`Created envelope ${data.request.requestCode}`);
      setCreateOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create request"
      );
    } finally {
      setSubmitting(false);
    }
  }

  function openSigningPad(req: SignatureRequestDTO) {
    if (!canEdit) {
      toast.error("Please sign in to sign agreements.");
      return;
    }
    setSigningTarget(req);
    setSigMode("draw");
    setTypedSignature(req.signerName);
    setConsentChecked(false);
    setHasDrawnInk(false);
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawnInk(false);
  }

  function getCanvasCoordinates(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasCoordinates(e);
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    isDrawingRef.current = true;
    setHasDrawnInk(true);
  }

  function handlePointerMove(e: PointerEvent<HTMLCanvasElement>) {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function handlePointerUp() {
    isDrawingRef.current = false;
  }

  async function submitSignature(e: FormEvent) {
    e.preventDefault();
    if (!signingTarget || !canEdit) return;
    if (!consentChecked) {
      toast.error("Confirm electronic consent before signing.");
      return;
    }

    let signatureImageUrl: string | null = null;
    if (sigMode === "draw") {
      if (!hasDrawnInk) {
        toast.error("Please draw your signature on the pad or switch to Type.");
        return;
      }
      signatureImageUrl =
        canvasRef.current?.toDataURL("image/png") ?? null;
    }

    const cleanName = typedSignature.trim() || signingTarget.signerName;

    setCompleting(true);
    try {
      const res = await fetch(`/api/sign/${signingTarget.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sign",
          signatureText: cleanName,
          signatureImageUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to finalize signature");
      }
      setRequests((prev) =>
        prev.map((item) =>
          item.id === signingTarget.id ? data.request : item
        )
      );
      setSigningTarget(null);
      setDetailTarget(data.request);
      toast.success(
        `Signed ${data.request.requestCode} (Cert ${data.request.certificateHash})`
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not record signature"
      );
    } finally {
      setCompleting(false);
    }
  }

  async function handleSendEnvelope(req: SignatureRequestDTO) {
    if (!canEdit) return;
    setActionId(req.id);
    try {
      const res = await fetch(`/api/sign/${req.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "sent" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to send envelope");
      }
      setRequests((prev) =>
        prev.map((item) => (item.id === req.id ? data.request : item))
      );
      toast.success(`Sent ${req.requestCode} to ${req.signerEmail}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not send request"
      );
    } finally {
      setActionId(null);
    }
  }

  async function handleDecline(req: SignatureRequestDTO) {
    if (!canEdit) return;
    setActionId(req.id);
    try {
      const res = await fetch(`/api/sign/${req.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "decline",
          reason: "Declined during review",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to decline request");
      }
      setRequests((prev) =>
        prev.map((item) => (item.id === req.id ? data.request : item))
      );
      toast.info(`${req.requestCode} marked declined`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not decline request"
      );
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(req: SignatureRequestDTO) {
    if (!canEdit) return;
    setActionId(req.id);
    try {
      const res = await fetch(`/api/sign/${req.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete envelope");
      }
      setRequests((prev) => prev.filter((item) => item.id !== req.id));
      if (detailTarget?.id === req.id) setDetailTarget(null);
      toast.success(`Deleted ${req.requestCode}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete envelope"
      );
    } finally {
      setActionId(null);
    }
  }

  function downloadCertificate(req: SignatureRequestDTO) {
    const lines = [
      "============================================",
      "BIZFLOW ERP - ELECTRONIC SIGNATURE CERTIFICATE",
      "============================================",
      `Envelope Code : ${req.requestCode}`,
      `Document Title: ${req.title}`,
      `Category      : ${SIGN_CATEGORY_LABELS[req.category]}`,
      `Status        : ${SIGN_STATUS_LABELS[req.status]}`,
      `Signer        : ${req.signerName} <${req.signerEmail}>`,
      `Signed Name   : ${req.signatureText || "-"}`,
      `Signed At     : ${req.signedAt || "-"}`,
      `SHA-256 Cert  : ${req.certificateHash || "-"}`,
      "",
      "--- AGREEMENT TERMS ---",
      req.termsText,
      "",
      "--- AUDIT TRAIL ---",
      ...req.auditLog.map(
        (ev) => `[${ev.timestamp}] ${ev.actorName}: ${ev.event}`
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${req.requestCode}-certificate.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="bf-icon-badge flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#714B67]">
            <PenTool className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Sign
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Send agreements for electronic signature, capture canvas signatures, and generate SHA-256 certificates.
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
          <span>New Signature Request</span>
        </button>
      </div>

      {/* Guest Preview Notice */}
      {currentUser.isGuest && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#714B67]" />
            <span>
              Viewing Sign in <strong>Guest Preview</strong> mode. Sign in to send agreements or capture electronic signatures.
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
            <span>Total Envelopes</span>
            <FileSignature className="h-4 w-4 text-[#714B67]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.total}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {kpis.declined} declined
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Awaiting Signature</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.awaiting}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Pending recipient action</p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Signed &amp; Certified</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.signed}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">SHA-256 verified</p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Vault Documents</span>
            <FileText className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.linkedVault}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Auto-tagged when signed</p>
        </div>
      </div>

      {/* Filters & Requests Table */}
      <div className="bf-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "all", label: "All Envelopes" },
                { key: "sent", label: "Awaiting Signature" },
                { key: "signed", label: "Signed" },
                { key: "draft", label: "Drafts" },
                { key: "declined", label: "Declined" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === tab.key
                    ? "bg-[#714B67] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SIG code, signer, cert..."
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-[#714B67] sm:w-56"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as "all" | SignCategory)
              }
              aria-label="Filter by category"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-[#714B67]"
            >
              <option value="all">All Categories</option>
              {SIGN_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {SIGN_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Envelope</th>
                <th className="py-2.5 pr-3">Agreement</th>
                <th className="py-2.5 pr-3">Signer</th>
                <th className="py-2.5 pr-3">Linked Record</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 pr-3">Certificate</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRequests.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No signature requests found. Click{" "}
                    <strong className="text-slate-700">
                      New Signature Request
                    </strong>{" "}
                    to send an agreement.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#714B67]">
                      {req.requestCode}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-900">{req.title}</p>
                      <p className="text-xs text-slate-500">
                        {SIGN_CATEGORY_LABELS[req.category]}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-800">
                        {req.signerName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {req.signerEmail}
                      </p>
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-600">
                      {req.documentCode
                        ? `Doc ${req.documentCode}`
                        : req.customerName || "-"}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          STATUS_BADGE_STYLES[req.status]
                        }`}
                      >
                        {SIGN_STATUS_LABELS[req.status]}
                      </span>
                    </td>
                    <td className="py-3 pr-3 font-mono text-xs text-slate-600">
                      {req.certificateHash ? (
                        <button
                          type="button"
                          onClick={() => setDetailTarget(req)}
                          className="font-semibold text-emerald-700 hover:underline"
                        >
                          {req.certificateHash}
                        </button>
                      ) : (
                        <span className="text-slate-400">
                          Due {formatDate(req.expiresAt)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canEdit && req.status === "draft" && (
                          <button
                            type="button"
                            onClick={() => handleSendEnvelope(req)}
                            disabled={actionId === req.id}
                            className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                          >
                            <Send className="h-3 w-3" />
                            <span>Send</span>
                          </button>
                        )}
                        {canEdit &&
                          (req.status === "sent" || req.status === "draft") && (
                            <button
                              type="button"
                              onClick={() => openSigningPad(req)}
                              className="inline-flex items-center gap-1 rounded bg-[#714B67] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#5E3D55]"
                            >
                              <PenTool className="h-3 w-3" />
                              <span>Sign Now</span>
                            </button>
                          )}
                        {canEdit && req.status === "sent" && (
                          <button
                            type="button"
                            onClick={() => handleDecline(req)}
                            disabled={actionId === req.id}
                            title="Decline envelope"
                            className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDetailTarget(req)}
                          title="View audit & certificate"
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#714B67]"
                        >
                          <FileCheck2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(req)}
                          disabled={!canEdit || actionId === req.id}
                          title="Delete envelope"
                          className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Envelope Modal */}
      {createOpen && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                Create Signature Request
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Agreement Title *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={180}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., 2026 Enterprise SaaS Service Agreement"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) =>
                      setFormCategory(e.target.value as SignCategory)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    {SIGN_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {SIGN_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Initial Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as "draft" | "sent")
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="sent">Send Immediately</option>
                    <option value="draft">Save as Draft</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    CRM Customer (Optional)
                  </label>
                  <select
                    value={formCustomerId}
                    onChange={(e) => handleCustomerPreset(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="">External Signer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.companyName})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Vault Document (Optional)
                  </label>
                  <select
                    value={formDocumentId}
                    onChange={(e) => setFormDocumentId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="">Standalone Envelope</option>
                    {documents.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.docCode} - {d.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Signer Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={formSignerName}
                    onChange={(e) => setFormSignerName(e.target.value)}
                    placeholder="Full Legal Name"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Signer Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={formSignerEmail}
                    onChange={(e) => setFormSignerEmail(e.target.value)}
                    placeholder="signer@company.com"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Expires On
                  </label>
                  <input
                    type="date"
                    value={formExpiresAt}
                    onChange={(e) => setFormExpiresAt(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Agreement Terms &amp; Clauses *
                </label>
                <textarea
                  rows={4}
                  required
                  minLength={5}
                  value={formTermsText}
                  onChange={(e) => setFormTermsText(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  {submitting ? "Creating..." : "Create Envelope"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Interactive Signing Ceremony Modal */}
      {signingTarget && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-[#714B67]">
                  {signingTarget.requestCode}
                </p>
                <h2 className="text-lg font-bold text-slate-900">
                  Sign: {signingTarget.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSigningTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={submitSignature} className="mt-4 space-y-4">
              <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                {signingTarget.termsText}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setSigMode("draw")}
                      className={`rounded-md px-3 py-1 font-semibold ${
                        sigMode === "draw"
                          ? "bg-white text-[#714B67] shadow-2xs"
                          : "text-slate-600"
                      }`}
                    >
                      Draw Signature
                    </button>
                    <button
                      type="button"
                      onClick={() => setSigMode("type")}
                      className={`rounded-md px-3 py-1 font-semibold ${
                        sigMode === "type"
                          ? "bg-white text-[#714B67] shadow-2xs"
                          : "text-slate-600"
                      }`}
                    >
                      Type Signature
                    </button>
                  </div>

                  {sigMode === "draw" && (
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Clear Pad</span>
                    </button>
                  )}
                </div>

                {sigMode === "draw" ? (
                  <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-2">
                    <canvas
                      ref={canvasRef}
                      width={520}
                      height={150}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerLeave={handlePointerUp}
                      className="h-36 w-full cursor-crosshair touch-none rounded bg-white"
                    />
                    <p className="mt-1 text-center text-[11px] text-slate-400">
                      Draw your signature cleanly inside the box above
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={typedSignature}
                      onChange={(e) => setTypedSignature(e.target.value)}
                      placeholder="Full legal signature"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                    />
                    <div className="rounded-xl border border-slate-200 bg-slate-50 py-5 text-center font-serif text-2xl italic text-slate-800">
                      {typedSignature || signingTarget.signerName}
                    </div>
                  </div>
                )}
              </div>

              <label className="flex items-start gap-2 rounded-lg bg-[#F5EFF3]/60 p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#714B67]"
                />
                <span>
                  I confirm that applying my electronic signature executes{" "}
                  <strong>{signingTarget.title}</strong> as{" "}
                  <strong>{signingTarget.signerName}</strong> with a SHA-256
                  audit certificate.
                </span>
              </label>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setSigningTarget(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={completing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {completing ? "Signing..." : "Adopt & Sign Envelope"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Certificate & Audit Log Modal */}
      {detailTarget && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-[#714B67]">
                  {detailTarget.requestCode} &middot;{" "}
                  {SIGN_CATEGORY_LABELS[detailTarget.category]}
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                  {detailTarget.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              {detailTarget.certificateHash && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 uppercase">
                      <ShieldCheck className="h-4 w-4" />
                      Verified Electronic Signature Certificate
                    </span>
                    <span className="font-mono text-xs font-bold text-emerald-700">
                      {detailTarget.certificateHash}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-emerald-800">
                    Signed by <strong>{detailTarget.signatureText}</strong> (
                    {detailTarget.signerEmail}) on{" "}
                    {formatDate(detailTarget.signedAt)}
                  </p>
                  {detailTarget.signatureImageUrl && (
                    <div className="mt-3 rounded-lg border border-emerald-200/80 bg-white p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={detailTarget.signatureImageUrl}
                        alt={`Signature of ${detailTarget.signatureText}`}
                        className="h-20 object-contain"
                      />
                    </div>
                  )}
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Agreement Clauses
                </h3>
                <div className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                  {detailTarget.termsText}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Audit Trail
                </h3>
                <div className="mt-2 space-y-2">
                  {detailTarget.auditLog.map((ev, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-slate-800">
                        {ev.event}
                      </span>
                      <span className="text-slate-400">
                        {ev.actorName} &middot; {formatDate(ev.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => downloadCertificate(detailTarget)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Certificate</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
