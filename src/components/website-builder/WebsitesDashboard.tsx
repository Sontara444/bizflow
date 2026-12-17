"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  Globe,
  Plus,
  Search,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
import { CreateWebsiteModal } from "@/components/website-builder/CreateWebsiteModal";
import { WebsiteCard } from "@/components/website-builder/WebsiteCard";
import { WebsiteEmptyState } from "@/components/website-builder/WebsiteEmptyState";
import { WebsitePreviewModal } from "@/components/website-builder/WebsitePreviewModal";
import {
  ROLE_LABELS,
  type WorkspaceUser,
} from "@/modules/employees/employee.types";
import type {
  BuilderWebsiteDTO,
  BuilderWebsiteStatus,
} from "@/modules/website-builder/builder-website.types";

interface WebsitesDashboardProps {
  currentUser: WorkspaceUser;
  initialWebsites: BuilderWebsiteDTO[];
}

/**
 * MongoDB-backed Website Builder Dashboard displaying persisted Websites,
 * status filters, search, creation modal, publish transitions, and links to `/websites/[id]`.
 */
export function WebsitesDashboard({
  currentUser,
  initialWebsites,
}: WebsitesDashboardProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;

  const [websites, setWebsites] =
    useState<BuilderWebsiteDTO[]>(initialWebsites);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | BuilderWebsiteStatus
  >("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [modalKey, setModalKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewWebsite, setPreviewWebsite] =
    useState<BuilderWebsiteDTO | null>(null);

  const filteredWebsites = useMemo(() => {
    const q = search.trim().toLowerCase();
    return websites.filter((site) => {
      if (statusFilter !== "all" && site.status !== statusFilter) return false;
      if (!q) return true;
      return (
        site.name.toLowerCase().includes(q) ||
        site.slug.toLowerCase().includes(q) ||
        site.siteCode.toLowerCase().includes(q)
      );
    });
  }, [websites, search, statusFilter]);

  function openCreateModal() {
    if (!canEdit) {
      toast.error("Please sign in to create a website.");
      return;
    }
    setModalKey((k) => k + 1);
    setModalOpen(true);
  }

  async function handleCreateWebsite(values: { name: string; slug: string }) {
    if (!canEdit) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/websites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create website");
      }
      setWebsites((prev) => [data.website, ...prev]);
      toast.success(`Created ${data.website.siteCode} ("${data.website.name}")`);
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create website"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTogglePublish(site: BuilderWebsiteDTO) {
    if (!canEdit) return;
    const action = site.status === "published" ? "unpublish" : "publish";
    setBusyId(site.id);
    try {
      const res = await fetch(`/api/websites/${site.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update publish status");
      }
      setWebsites((prev) =>
        prev.map((item) => (item.id === site.id ? data.website : item))
      );
      if (previewWebsite?.id === site.id) {
        setPreviewWebsite(data.website);
      }
      toast.success(
        action === "publish"
          ? `Published at /sites/${data.website.slug}`
          : `Moved "${data.website.name}" back to Draft`
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update publish status"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteWebsite(site: BuilderWebsiteDTO) {
    if (!canEdit) return;
    setBusyId(site.id);
    try {
      const res = await fetch(`/api/websites/${site.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete website");
      }
      setWebsites((prev) => prev.filter((item) => item.id !== site.id));
      if (previewWebsite?.id === site.id) {
        setPreviewWebsite(null);
      }
      toast.success(`Deleted "${site.name}"`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete website"
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Control Card */}
      <div className="bf-card px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="bf-icon-badge">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  Websites
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#714B67]/15 bg-[#F7F1F5] px-2.5 py-0.5 text-xs font-medium text-[#714B67]">
                  <Shield className="h-3 w-3" />
                  {ROLE_LABELS[currentUser.role]}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Create, compose page sections, preview, and publish live BizFlow ERP websites.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/website"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#714B67]" />
              <span>Storefront CMS</span>
            </Link>

            <button
              type="button"
              onClick={openCreateModal}
              disabled={!canEdit}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#714B67] px-4 text-xs font-semibold text-white shadow-[0_2px_6px_rgba(113,75,103,0.2)] transition-colors hover:bg-[#5E3C55] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Website</span>
            </button>
          </div>
        </div>
      </div>

      {/* Guest Preview Notice */}
      {currentUser.isGuest && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#714B67]" />
            <span>
              Viewing Websites in <strong>Guest Preview</strong> mode. Sign in to create, edit, or publish websites.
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

      {/* Empty State or Search/Filter + Card Grid */}
      {websites.length === 0 ? (
        <WebsiteEmptyState onCreateClick={openCreateModal} />
      ) : (
        <div className="space-y-4">
          <div className="bf-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-xs flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search website name or slug..."
                className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-[#714B67]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: "all", label: `All (${websites.length})` },
                  {
                    key: "draft",
                    label: `Draft (${websites.filter((s) => s.status === "draft").length})`,
                  },
                  {
                    key: "published",
                    label: `Published (${websites.filter((s) => s.status === "published").length})`,
                  },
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
          </div>

          {filteredWebsites.length === 0 ? (
            <div className="bf-card py-12 text-center text-sm text-slate-500">
              No websites match &ldquo;{search}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredWebsites.map((site) => (
                <WebsiteCard
                  key={site.id}
                  website={site}
                  canEdit={canEdit}
                  busy={busyId === site.id}
                  onPreview={(item) => setPreviewWebsite(item)}
                  onTogglePublish={handleTogglePublish}
                  onDelete={handleDeleteWebsite}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <CreateWebsiteModal
        key={modalKey}
        open={modalOpen}
        existingSlugs={websites.map((w) => w.slug)}
        submitting={submitting}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreateWebsite}
      />

      <WebsitePreviewModal
        website={previewWebsite}
        onClose={() => setPreviewWebsite(null)}
      />
    </div>
  );
}
