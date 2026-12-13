"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Edit3,
  Eye,
  Mail,
  MousePointerClick,
  Plus,
  Search,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { WorkspaceUser } from "@/modules/employees/employee.types";
import {
  AUDIENCE_SEGMENT_LABELS,
  AUDIENCE_SEGMENTS,
  CAMPAIGN_STATUS_LABELS,
  type AudienceRecipientDTO,
  type AudienceSegment,
  type CampaignStatus,
  type MarketingCampaignDTO,
} from "@/modules/marketing/marketing.types";

interface MarketingWorkspaceProps {
  currentUser: WorkspaceUser;
  initialCampaigns: MarketingCampaignDTO[];
  audienceSummary: Record<AudienceSegment, number>;
  sampleContacts: AudienceRecipientDTO[];
}

const STATUS_BADGE_STYLES: Record<CampaignStatus, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  scheduled: "border-sky-200 bg-sky-50 text-sky-700",
  sent: "border-emerald-200 bg-emerald-50 text-emerald-700",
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

const TEMPLATE_PRESETS: Array<{
  label: string;
  subject: string;
  previewText: string;
  bodyText: string;
  ctaLabel: string;
  ctaUrl: string;
}> = [
  {
    label: "Product Launch",
    subject: "Introducing New Stock & Upgrades on BizFlow Shop",
    previewText: "Fresh catalog additions are ready for immediate order.",
    bodyText:
      "Hello team,\n\nWe just expanded our online storefront with newly stocked items ready for fast dispatch.\n\nVisit our catalog to review pricing, live availability, and bulk order quotes directly with your BizFlow account.",
    ctaLabel: "Browse Storefront",
    ctaUrl: "/shop",
  },
  {
    label: "Pipeline Check-in",
    subject: "Quick update on your upcoming project quote",
    previewText: "Special Q4 commercial terms available through month-end.",
    bodyText:
      "Hi there,\n\nThank you for connecting with our sales desk. We wanted to follow up on your quotation and ensure your team has everything needed to move forward smoothly.",
    ctaLabel: "Review Catalog",
    ctaUrl: "/shop",
  },
  {
    label: "Subscriber Digest",
    subject: "Monthly Customer Digest & Productivity Tips",
    previewText: "Helpful updates, workflows, and account support links.",
    bodyText:
      "Dear subscriber,\n\nThank you for continuing your recurring subscription with us. Reach out anytime via our Helpdesk portal if your team needs additional seats or onboarding assistance.",
    ctaLabel: "Visit Storefront",
    ctaUrl: "/shop",
  },
];

export function MarketingWorkspace({
  currentUser,
  initialCampaigns,
  audienceSummary,
  sampleContacts,
}: MarketingWorkspaceProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;

  const [campaigns, setCampaigns] =
    useState<MarketingCampaignDTO[]>(initialCampaigns);
  const [activeTab, setActiveTab] = useState<"campaigns" | "audience">(
    "campaigns"
  );
  const [statusFilter, setStatusFilter] = useState<"all" | CampaignStatus>(
    "all"
  );
  const [search, setSearch] = useState("");

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] =
    useState<MarketingCampaignDTO | null>(null);
  const [formName, setFormName] = useState("");
  const [formSubject, setFormSubject] = useState("");
  const [formPreviewText, setFormPreviewText] = useState("");
  const [formSegment, setFormSegment] =
    useState<AudienceSegment>("all_contacts");
  const [formCtaLabel, setFormCtaLabel] = useState("Explore Storefront");
  const [formCtaUrl, setFormCtaUrl] = useState("/shop");
  const [formScheduledFor, setFormScheduledFor] = useState("");
  const [formBodyText, setFormBodyText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  // Preview / Telemetry modal
  const [inspectTarget, setInspectTarget] =
    useState<MarketingCampaignDTO | null>(null);

  const kpis = useMemo(() => {
    let sentCampaigns = 0;
    let totalSent = 0;
    let totalOpened = 0;
    let totalClicked = 0;

    for (const c of campaigns) {
      if (c.status === "sent") {
        sentCampaigns += 1;
        totalSent += c.metrics.sentCount;
        totalOpened += c.metrics.openedCount;
        totalClicked += c.metrics.clickedCount;
      }
    }

    const avgOpenRate =
      totalSent > 0 ? Math.round((totalOpened / totalSent) * 100) : 0;
    const avgClickRate =
      totalSent > 0 ? Math.round((totalClicked / totalSent) * 100) : 0;

    return {
      reachableContacts: audienceSummary.all_contacts,
      customersCount: audienceSummary.customers,
      leadsCount: audienceSummary.leads,
      sentCampaigns,
      totalSent,
      totalClicked,
      avgOpenRate,
      avgClickRate,
    };
  }, [campaigns, audienceSummary]);

  const filteredCampaigns = useMemo(() => {
    const query = search.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!query) return true;
      return (
        c.campaignCode.toLowerCase().includes(query) ||
        c.name.toLowerCase().includes(query) ||
        c.subject.toLowerCase().includes(query)
      );
    });
  }, [campaigns, statusFilter, search]);

  const filteredContacts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return sampleContacts;
    return sampleContacts.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        c.email.toLowerCase().includes(query) ||
        c.companyName.toLowerCase().includes(query)
    );
  }, [sampleContacts, search]);

  function openCreateModal() {
    if (!canEdit) {
      toast.error("Please sign in to create email campaigns.");
      return;
    }
    setEditingCampaign(null);
    setFormName("");
    setFormSubject("");
    setFormPreviewText("");
    setFormSegment("all_contacts");
    setFormCtaLabel("Explore Storefront");
    setFormCtaUrl("/shop");
    setFormScheduledFor("");
    setFormBodyText(TEMPLATE_PRESETS[0].bodyText);
    setModalOpen(true);
  }

  function openEditModal(c: MarketingCampaignDTO) {
    if (!canEdit) return;
    setEditingCampaign(c);
    setFormName(c.name);
    setFormSubject(c.subject);
    setFormPreviewText(c.previewText);
    setFormSegment(c.audienceSegment);
    setFormCtaLabel(c.ctaLabel);
    setFormCtaUrl(c.ctaUrl);
    setFormScheduledFor(c.scheduledFor ? c.scheduledFor.slice(0, 10) : "");
    setFormBodyText(c.bodyText);
    setModalOpen(true);
  }

  function applyPreset(preset: (typeof TEMPLATE_PRESETS)[number]) {
    setFormSubject(preset.subject);
    setFormPreviewText(preset.previewText);
    setFormBodyText(preset.bodyText);
    setFormCtaLabel(preset.ctaLabel);
    setFormCtaUrl(preset.ctaUrl);
    if (!formName.trim()) {
      setFormName(preset.label);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;

    setSubmitting(true);
    try {
      if (editingCampaign) {
        const res = await fetch(`/api/marketing/${editingCampaign.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName.trim(),
            subject: formSubject.trim(),
            previewText: formPreviewText.trim(),
            bodyText: formBodyText.trim(),
            ctaLabel: formCtaLabel.trim(),
            ctaUrl: formCtaUrl.trim(),
            audienceSegment: formSegment,
            scheduledFor: formScheduledFor || null,
            status: formScheduledFor ? "scheduled" : "draft",
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to update campaign");
        }
        setCampaigns((prev) =>
          prev.map((c) => (c.id === editingCampaign.id ? data.campaign : c))
        );
        toast.success(`Updated ${data.campaign.campaignCode}`);
      } else {
        const res = await fetch("/api/marketing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName.trim(),
            subject: formSubject.trim(),
            previewText: formPreviewText.trim(),
            bodyText: formBodyText.trim(),
            ctaLabel: formCtaLabel.trim(),
            ctaUrl: formCtaUrl.trim(),
            audienceSegment: formSegment,
            scheduledFor: formScheduledFor || null,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to create campaign");
        }
        setCampaigns((prev) => [data.campaign, ...prev]);
        toast.success(`Created ${data.campaign.campaignCode}`);
      }

      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save campaign"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendCampaign(c: MarketingCampaignDTO) {
    if (!canEdit) return;
    setActionId(c.id);
    try {
      const res = await fetch(`/api/marketing/${c.id}/send`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to dispatch campaign");
      }
      setCampaigns((prev) =>
        prev.map((item) => (item.id === c.id ? data.campaign : item))
      );
      setInspectTarget(data.campaign);
      toast.success(
        `Sent ${data.campaign.campaignCode} to ${data.campaign.metrics.sentCount} CRM contacts`
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not send campaign"
      );
    } finally {
      setActionId(null);
    }
  }

  async function handleTrackEvent(
    c: MarketingCampaignDTO,
    event: "open" | "click"
  ) {
    if (!canEdit) return;
    setActionId(c.id);
    try {
      const res = await fetch(`/api/marketing/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to record engagement");
      }
      setCampaigns((prev) =>
        prev.map((item) => (item.id === c.id ? data.campaign : item))
      );
      if (inspectTarget?.id === c.id) {
        setInspectTarget(data.campaign);
      }
      toast.success(`Recorded ${event} event`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update engagement"
      );
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(c: MarketingCampaignDTO) {
    if (!canEdit) return;
    setActionId(c.id);
    try {
      const res = await fetch(`/api/marketing/${c.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete campaign");
      }
      setCampaigns((prev) => prev.filter((item) => item.id !== c.id));
      if (inspectTarget?.id === c.id) setInspectTarget(null);
      toast.success(`Deleted ${c.campaignCode}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete campaign"
      );
    } finally {
      setActionId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="bf-icon-badge flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#714B67]">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Email Marketing
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Build email campaigns, segment live CRM Customers, Leads &amp; Subscribers, and track delivery telemetry.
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
          <span>New Campaign</span>
        </button>
      </div>

      {/* Guest Preview Notice */}
      {currentUser.isGuest && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#714B67]" />
            <span>
              Viewing Email Marketing in <strong>Guest Preview</strong> mode. Sign in to compose or dispatch campaigns.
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
            <span>Reachable Contacts</span>
            <Users className="h-4 w-4 text-[#714B67]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.reachableContacts}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {kpis.customersCount} customers &middot; {kpis.leadsCount} leads
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Campaigns Sent</span>
            <Send className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.sentCampaigns}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {kpis.totalSent} emails delivered
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Avg Open Rate</span>
            <BarChart3 className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.avgOpenRate}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Recipient opens tracked
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Avg Click Rate</span>
            <MousePointerClick className="h-4 w-4 text-[#714B67]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.avgClickRate}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {kpis.totalClicked} CTA clicks recorded
          </p>
        </div>
      </div>

      {/* Main Workspace Tabs */}
      <div className="bf-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab("campaigns")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "campaigns"
                    ? "bg-white text-[#714B67] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Campaigns ({campaigns.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("audience")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "audience"
                    ? "bg-white text-[#714B67] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                CRM Audience ({audienceSummary.all_contacts})
              </button>
            </div>

            {activeTab === "campaigns" && (
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { key: "all", label: "All" },
                    { key: "draft", label: "Draft" },
                    { key: "scheduled", label: "Scheduled" },
                    { key: "sent", label: "Sent" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      statusFilter === tab.key
                        ? "bg-[#714B67] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === "campaigns"
                  ? "Search campaigns, subject..."
                  : "Search contact name or email..."
              }
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-[#714B67] sm:w-64"
            />
          </div>
        </div>

        {activeTab === "campaigns" ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="py-2.5 pr-3">Code</th>
                  <th className="py-2.5 pr-3">Campaign &amp; Subject</th>
                  <th className="py-2.5 pr-3">Audience Segment</th>
                  <th className="py-2.5 pr-3 text-right">Recipients</th>
                  <th className="py-2.5 pr-3">Open / Click</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCampaigns.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-sm text-slate-500"
                    >
                      No email campaigns created yet. Click{" "}
                      <strong className="text-slate-700">New Campaign</strong>{" "}
                      to reach your CRM Customers and Leads.
                    </td>
                  </tr>
                ) : (
                  filteredCampaigns.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#714B67]">
                        {c.campaignCode}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-900">{c.name}</p>
                        <p className="line-clamp-1 text-xs text-slate-500">
                          Subject: {c.subject}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-700">
                        {AUDIENCE_SEGMENT_LABELS[c.audienceSegment]}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-slate-900 tabular-nums">
                        {c.status === "sent"
                          ? c.metrics.sentCount
                          : c.estimatedAudienceCount}
                      </td>
                      <td className="py-3 pr-3 text-xs tabular-nums">
                        {c.status === "sent" ? (
                          <div className="space-y-0.5">
                            <p className="text-slate-700">
                              Open:{" "}
                              <strong>{c.metrics.openRatePercent}%</strong> (
                              {c.metrics.openedCount})
                            </p>
                            <p className="text-slate-500">
                              Click:{" "}
                              <strong>{c.metrics.clickRatePercent}%</strong> (
                              {c.metrics.clickedCount})
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">
                            {c.scheduledFor
                              ? `Scheduled ${formatDate(c.scheduledFor)}`
                              : "Ready to send"}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            STATUS_BADGE_STYLES[c.status]
                          }`}
                        >
                          {CAMPAIGN_STATUS_LABELS[c.status]}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && c.status !== "sent" && (
                            <button
                              type="button"
                              onClick={() => handleSendCampaign(c)}
                              disabled={actionId === c.id}
                              className="inline-flex items-center gap-1 rounded bg-[#714B67] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#5E3D55] disabled:opacity-50"
                            >
                              <Send className="h-3 w-3" />
                              <span>Send</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setInspectTarget(c)}
                            title="Inspect campaign & telemetry"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#714B67]"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {c.status !== "sent" && (
                            <button
                              type="button"
                              onClick={() => openEditModal(c)}
                              disabled={!canEdit}
                              title="Edit campaign"
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#714B67] disabled:opacity-40"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(c)}
                            disabled={!canEdit || actionId === c.id}
                            title="Delete campaign"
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
        ) : (
          /* Audience Directory Tab */
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {AUDIENCE_SEGMENTS.map((seg) => (
                <div
                  key={seg}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
                >
                  <p className="text-xs font-medium text-slate-500">
                    {AUDIENCE_SEGMENT_LABELS[seg]}
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                    {audienceSummary[seg]}
                  </p>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Contact Name</th>
                    <th className="py-2.5 pr-3">Email Address</th>
                    <th className="py-2.5 pr-3">Company</th>
                    <th className="py-2.5">CRM Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredContacts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-8 text-center text-sm text-slate-500"
                      >
                        No contacts found matching your search.
                      </td>
                    </tr>
                  ) : (
                    filteredContacts.map((contact) => (
                      <tr
                        key={`${contact.source}-${contact.email}`}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="py-2.5 pr-3 font-medium text-slate-900">
                          {contact.name}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {contact.email}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {contact.companyName || "-"}
                        </td>
                        <td className="py-2.5">
                          <span className="rounded-full bg-[#F5EFF3] px-2 py-0.5 text-xs font-semibold capitalize text-[#714B67]">
                            {contact.source}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Campaign Modal */}
      {modalOpen && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editingCampaign
                  ? `Edit ${editingCampaign.campaignCode}`
                  : "Create Email Campaign"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!editingCampaign && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                  <Sparkles className="h-3.5 w-3.5 text-[#714B67]" />
                  Templates:
                </span>
                {TEMPLATE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#714B67]/30 hover:text-[#714B67]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Campaign Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g., Q4 Enterprise Outreach"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Target CRM Segment
                  </label>
                  <select
                    value={formSegment}
                    onChange={(e) =>
                      setFormSegment(e.target.value as AudienceSegment)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    {AUDIENCE_SEGMENTS.map((seg) => (
                      <option key={seg} value={seg}>
                        {AUDIENCE_SEGMENT_LABELS[seg]} ({audienceSummary[seg]})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Subject Line *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    placeholder="Compelling email subject..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Schedule Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={formScheduledFor}
                    onChange={(e) => setFormScheduledFor(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Preview Snippet
                </label>
                <input
                  type="text"
                  maxLength={220}
                  value={formPreviewText}
                  onChange={(e) => setFormPreviewText(e.target.value)}
                  placeholder="Short inbox preview line..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Body Copy *
                </label>
                <textarea
                  rows={6}
                  required
                  minLength={5}
                  value={formBodyText}
                  onChange={(e) => setFormBodyText(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    CTA Button Label
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={formCtaLabel}
                    onChange={(e) => setFormCtaLabel(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    CTA Destination Path
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={formCtaUrl}
                    onChange={(e) => setFormCtaUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>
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
                    : editingCampaign
                      ? "Save Changes"
                      : "Save Campaign"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Campaign Preview & Telemetry Modal */}
      {inspectTarget && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-[#714B67]">
                  {inspectTarget.campaignCode} &middot;{" "}
                  {CAMPAIGN_STATUS_LABELS[inspectTarget.status]}
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                  {inspectTarget.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-500">
                  Subject: {inspectTarget.subject}
                </p>
                {inspectTarget.previewText && (
                  <p className="mt-0.5 text-xs text-slate-400">
                    {inspectTarget.previewText}
                  </p>
                )}
                <div className="mt-3 rounded-lg bg-white p-4 whitespace-pre-wrap text-slate-700 shadow-2xs">
                  {inspectTarget.bodyText}
                  <div className="mt-4">
                    <Link
                      href={inspectTarget.ctaUrl || "/shop"}
                      className="inline-flex rounded-lg bg-[#714B67] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5E3D55]"
                    >
                      {inspectTarget.ctaLabel || "Explore Storefront"}
                    </Link>
                  </div>
                </div>
              </div>

              {inspectTarget.status === "sent" && (
                <>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-xl border border-slate-200 p-3">
                      <p className="text-xs text-slate-500">Delivered</p>
                      <p className="text-xl font-bold text-slate-900">
                        {inspectTarget.metrics.deliveredCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3">
                      <p className="text-xs text-slate-500">Opened</p>
                      <p className="text-xl font-bold text-sky-700">
                        {inspectTarget.metrics.openedCount} (
                        {inspectTarget.metrics.openRatePercent}%)
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3">
                      <p className="text-xs text-slate-500">Clicked</p>
                      <p className="text-xl font-bold text-emerald-700">
                        {inspectTarget.metrics.clickedCount} (
                        {inspectTarget.metrics.clickRatePercent}%)
                      </p>
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        Record Engagement:
                      </span>
                      <button
                        type="button"
                        onClick={() => handleTrackEvent(inspectTarget, "open")}
                        disabled={actionId === inspectTarget.id}
                        className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                      >
                        +1 Open
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleTrackEvent(inspectTarget, "click")
                        }
                        disabled={actionId === inspectTarget.id}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        +1 CTA Click
                      </button>
                    </div>
                  )}

                  {inspectTarget.recipients.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                        Dispatched Recipients ({inspectTarget.recipients.length})
                      </h3>
                      <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2.5 text-xs">
                        {inspectTarget.recipients.map((rec) => (
                          <div
                            key={rec.email}
                            className="flex items-center justify-between border-b border-slate-100 py-1 last:border-b-0"
                          >
                            <span className="font-medium text-slate-800">
                              {rec.name} &lt;{rec.email}&gt;
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] capitalize text-slate-600">
                              {rec.source}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
