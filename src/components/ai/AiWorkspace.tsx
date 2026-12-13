"use client";

import { useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Bot,
  Info,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/format";
import {
  type AiFocusDomain,
  type AiSessionDTO,
  type ErpLiveSnapshot,
} from "@/modules/ai/ai.types";
import type { WorkspaceUser } from "@/modules/employees/employee.types";

interface AiWorkspaceProps {
  currentUser: WorkspaceUser;
  initialSnapshot: ErpLiveSnapshot;
  initialSessions: AiSessionDTO[];
  hasExternalLlm: boolean;
}

const DOMAIN_OPTIONS: Array<{ value: AiFocusDomain; label: string }> = [
  { value: "executive", label: "Executive Overview" },
  { value: "finance", label: "Finance & Cashflow" },
  { value: "inventory", label: "Inventory & Supply" },
  { value: "crm_sales", label: "CRM, Sales & MRR" },
  { value: "services", label: "Projects & Helpdesk" },
  { value: "hr", label: "HR & Planning" },
];

const QUICK_PROMPTS: Array<{
  label: string;
  domain: AiFocusDomain;
  prompt: string;
}> = [
  {
    label: "Executive Briefing",
    domain: "executive",
    prompt: "Give me an executive briefing across revenue, stock, and open support SLAs.",
  },
  {
    label: "Cashflow & Overdue Invoices",
    domain: "finance",
    prompt: "Summarize collected revenue, overdue customer invoices, and unpaid vendor bills.",
  },
  {
    label: "Low Stock Reorder Check",
    domain: "inventory",
    prompt: "Which SKUs are low on stock and what purchase actions should we take?",
  },
  {
    label: "CRM Pipeline & MRR",
    domain: "crm_sales",
    prompt: "Analyze open CRM deal pipeline value and active subscription MRR.",
  },
  {
    label: "Support SLA & Projects",
    domain: "services",
    prompt: "Review Helpdesk SLA breaches and active Project delivery status.",
  },
  {
    label: "HR Leave Coverage",
    domain: "hr",
    prompt: "Check pending HR time-off approvals affecting shift planning.",
  },
];

function renderSafeMarkdown(text: string) {
  return text.split(/\r?\n/).map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={idx} className="h-2" />;
    if (trimmed.startsWith("### ")) {
      return (
        <h3 key={idx} className="mt-2 text-sm font-bold text-slate-900">
          {trimmed.slice(4)}
        </h3>
      );
    }
    const cleaned = trimmed.replace(/\*\*(.*?)\*\*/g, "$1");
    if (cleaned.startsWith("- ")) {
      return (
        <div key={idx} className="flex items-start gap-2 pl-1 text-slate-700">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#714B67]" />
          <p className="leading-relaxed">{cleaned.slice(2)}</p>
        </div>
      );
    }
    return (
      <p key={idx} className="leading-relaxed text-slate-700">
        {cleaned}
      </p>
    );
  });
}

export function AiWorkspace({
  currentUser,
  initialSnapshot,
  initialSessions,
  hasExternalLlm,
}: AiWorkspaceProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;

  const [snapshot, setSnapshot] = useState<ErpLiveSnapshot>(initialSnapshot);
  const [sessions, setSessions] = useState<AiSessionDTO[]>(initialSessions);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    initialSessions[0]?.id ?? null
  );
  const [selectedDomain, setSelectedDomain] =
    useState<AiFocusDomain>("executive");
  const [promptInput, setPromptInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [exportingIdx, setExportingIdx] = useState<number | null>(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? null,
    [sessions, activeSessionId]
  );

  async function refreshTelemetry() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/ai");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to refresh telemetry");
      }
      setSnapshot(data.snapshot);
      setSessions(data.sessions);
      toast.success("Synced live MongoDB telemetry");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not refresh telemetry"
      );
    } finally {
      setRefreshing(false);
    }
  }

  async function submitPrompt(
    text: string,
    overrideDomain?: AiFocusDomain,
    startNewThread = false
  ) {
    if (!canEdit) {
      toast.error("Please sign in to query BizFlow AI Copilot.");
      return;
    }
    const clean = text.trim();
    if (clean.length < 2) return;

    setAsking(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: startNewThread ? undefined : (activeSession?.id ?? undefined),
          prompt: clean,
          domain: overrideDomain ?? selectedDomain,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "AI query failed");
      }

      setSnapshot(data.snapshot);
      setSessions((prev) => {
        const exists = prev.some((s) => s.id === data.session.id);
        if (exists) {
          return prev.map((s) =>
            s.id === data.session.id ? data.session : s
          );
        }
        return [data.session, ...prev];
      });
      setActiveSessionId(data.session.id);
      setPromptInput("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to query AI");
    } finally {
      setAsking(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitPrompt(promptInput);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitPrompt(promptInput);
    }
  }

  async function handleExport(
    action: "save_to_knowledge" | "post_to_discuss",
    content: string,
    msgIdx: number
  ) {
    if (!canEdit) return;
    setExportingIdx(msgIdx);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          title: activeSession?.title
            ? `AI Briefing: ${activeSession.title}`
            : "AI Operational Briefing",
          content,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Export failed");
      }
      toast.success(
        action === "save_to_knowledge"
          ? `Saved to Knowledge (${data.exported.recordCode})`
          : "Shared briefing to Discuss (#general)"
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not export brief");
    } finally {
      setExportingIdx(null);
    }
  }

  async function handleDeleteSession(id: string) {
    if (!canEdit) return;
    try {
      const res = await fetch(`/api/ai/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Delete failed");
      }
      setSessions((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (activeSessionId === id) {
          setActiveSessionId(next[0]?.id ?? null);
        }
        return next;
      });
      toast.success("Conversation removed");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete session"
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="bf-icon-badge flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#714B67]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                AI Copilot
              </h1>
              <span className="rounded-full border border-[#714B67]/25 bg-[#F5EFF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#714B67]">
                {hasExternalLlm ? "Gemini + Live MongoDB" : "Live ERP Query Engine"}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-slate-500">
              Real-time operational assistant analyzing live Inventory, Accounting, CRM, Subscriptions, and SLAs.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refreshTelemetry}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-[#714B67]/30 hover:text-[#714B67]"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>Refresh Data</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSessionId(null)}
            disabled={!canEdit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5E3D55] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>New Thread</span>
          </button>
        </div>
      </div>

      {/* Guest Preview Notice */}
      {currentUser.isGuest && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#714B67]" />
            <span>
              Viewing AI Copilot in <strong>Guest Preview</strong> mode. Sign in to run custom ERP queries or export briefings to Knowledge &amp; Discuss.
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

      {/* Live Snapshot KPIs & Automated Operational Alerts */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="bf-card rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Collected Revenue</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(snapshot.collectedRevenueCents)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Receivables: {formatCurrency(snapshot.outstandingReceivablesCents)}
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Pipeline &amp; MRR</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(snapshot.openPipelineValueCents)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            MRR: {formatCurrency(snapshot.mrrCents)}/mo ({snapshot.activeSubscriptionsCount} subs)
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Inventory Health</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {snapshot.lowStockCount} low stock
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Out of {snapshot.activeProductsCount} active SKUs
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Service &amp; HR</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {snapshot.openTicketsCount} open tickets
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {snapshot.slaBreachedTicketsCount} SLA overdue &middot;{" "}
            {snapshot.pendingLeavesCount} pending leaves
          </p>
        </div>
      </div>

      {/* Live Anomaly Insights */}
      <section className="bf-card rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            Automated Cross-Module Insights
          </h2>
          <span className="text-xs text-slate-400">
            Computed directly from MongoDB collections
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {snapshot.insights.map((insight) => (
            <div
              key={insight.id}
              className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                insight.severity === "critical"
                  ? "border-rose-200 bg-rose-50/50"
                  : insight.severity === "warning"
                    ? "border-amber-200 bg-amber-50/50"
                    : "border-slate-200/80 bg-slate-50/70"
              }`}
            >
              <div>
                <div className="flex items-start gap-2">
                  {insight.severity === "critical" ? (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  ) : insight.severity === "warning" ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  ) : (
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#714B67]" />
                  )}
                  <h3 className="text-xs font-bold text-slate-900">
                    {insight.title}
                  </h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {insight.detail}
                </p>
              </div>

              <div className="mt-3">
                <Link
                  href={insight.href}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#714B67] hover:underline"
                >
                  <span>{insight.ctaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Split Copilot Conversation Workspace */}
      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        {/* Left Sidebar: Quick Prompts & Saved Threads */}
        <aside className="bf-card h-fit rounded-2xl p-4">
          <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Analysis Domain
          </label>
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value as AiFocusDomain)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#714B67]"
          >
            {DOMAIN_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <h2 className="mt-4 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            1-Click Copilot Prompts
          </h2>
          <div className="mt-2 space-y-1">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp.label}
                type="button"
                disabled={!canEdit || asking}
                onClick={() => submitPrompt(qp.prompt, qp.domain)}
                className="flex w-full items-center justify-between rounded-lg border border-slate-200/70 bg-slate-50/70 px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:border-[#714B67]/30 hover:bg-[#F5EFF3]/60 hover:text-[#714B67] disabled:opacity-50"
              >
                <span className="truncate">{qp.label}</span>
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#714B67]" />
              </button>
            ))}
          </div>

          <h2 className="mt-5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Saved Sessions ({sessions.length})
          </h2>
          <div className="mt-2 max-h-60 space-y-1 overflow-y-auto pr-0.5">
            {sessions.length === 0 ? (
              <p className="px-2 py-2 text-xs text-slate-400">
                Ask a question to start your first saved thread.
              </p>
            ) : (
              sessions.map((sess) => (
                <div
                  key={sess.id}
                  className={`flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-xs ${
                    activeSession?.id === sess.id
                      ? "bg-[#F5EFF3] font-semibold text-[#714B67]"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveSessionId(sess.id)}
                    className="min-w-0 flex-1 truncate text-left"
                  >
                    {sess.title}
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(sess.id)}
                      title="Delete session"
                      className="rounded p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Right Conversation Canvas */}
        <section className="bf-card flex min-h-[480px] flex-col justify-between rounded-2xl">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-[#714B67]" />
                <span className="text-sm font-bold text-slate-900">
                  {activeSession
                    ? `${activeSession.sessionCode} · ${activeSession.title}`
                    : "New BizFlow Copilot Analysis"}
                </span>
              </div>
              {activeSession && (
                <span className="text-[11px] text-slate-400">
                  {activeSession.messages.length} turns
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {!activeSession ? (
              <div className="flex flex-col items-center justify-center py-14 text-center">
                <div className="bf-icon-badge flex h-12 w-12 items-center justify-center rounded-xl text-[#714B67]">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  Ask Anything About Your Live ERP Data
                </h3>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                  Choose a 1-click prompt on the left or type a question below to analyze Invoices, Low Stock, CRM Pipeline, MRR, or Support SLAs from MongoDB.
                </p>
              </div>
            ) : (
              activeSession.messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border p-4 text-sm ${
                    msg.role === "user"
                      ? "ml-auto max-w-xl border-[#714B67]/25 bg-[#F5EFF3]/70 text-slate-900"
                      : "border-slate-200/80 bg-white text-slate-800"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase">
                    <span
                      className={
                        msg.role === "user"
                          ? "text-[#714B67]"
                          : "text-slate-500"
                      }
                    >
                      {msg.role === "user" ? "You" : "BizFlow AI Copilot"}
                    </span>
                  </div>

                  {msg.role === "user" ? (
                    <p>{msg.content}</p>
                  ) : (
                    <div className="space-y-1">
                      {renderSafeMarkdown(msg.content)}

                      {msg.citedLinks.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5 pt-2">
                          {msg.citedLinks.map((lnk) => (
                            <Link
                              key={lnk.href}
                              href={lnk.href}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#714B67]/25 bg-[#F5EFF3]/70 px-2.5 py-1 text-xs font-semibold text-[#714B67] hover:bg-[#EDE0EA]"
                            >
                              <span>{lnk.label}</span>
                              <ArrowRight className="h-3 w-3" />
                            </Link>
                          ))}
                        </div>
                      )}

                      {canEdit && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                          <button
                            type="button"
                            disabled={exportingIdx === idx}
                            onClick={() =>
                              handleExport(
                                "save_to_knowledge",
                                msg.content,
                                idx
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#714B67]/30 hover:text-[#714B67]"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>Save to Knowledge</span>
                          </button>

                          <button
                            type="button"
                            disabled={exportingIdx === idx}
                            onClick={() =>
                              handleExport(
                                "post_to_discuss",
                                msg.content,
                                idx
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#714B67]/30 hover:text-[#714B67]"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>Share to #general</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleFormSubmit}
            className="border-t border-slate-100 bg-slate-50/50 p-4"
          >
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                disabled={!canEdit || asking}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  canEdit
                    ? "Ask BizFlow AI about cashflow, low stock, deals, MRR, or SLAs..."
                    : "Sign in to ask questions and save AI briefings..."
                }
                className="flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#714B67] disabled:bg-slate-100"
              />
              <button
                type="submit"
                disabled={!canEdit || asking || promptInput.trim().length < 2}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#714B67] px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5E3D55] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>{asking ? "Analyzing..." : "Ask AI"}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
