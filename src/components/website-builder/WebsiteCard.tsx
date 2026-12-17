"use client";

import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  Globe,
  Layers,
  Trash2,
} from "lucide-react";
import type {
  BuilderWebsiteDTO,
  BuilderWebsiteStatus,
} from "@/modules/website-builder/builder-website.types";

interface WebsiteCardProps {
  website: BuilderWebsiteDTO;
  canEdit: boolean;
  busy: boolean;
  onPreview: (website: BuilderWebsiteDTO) => void;
  onTogglePublish: (website: BuilderWebsiteDTO) => void;
  onDelete: (website: BuilderWebsiteDTO) => void;
}

const STATUS_BADGE_STYLES: Record<BuilderWebsiteStatus, string> = {
  draft: "border-amber-200 bg-amber-50 text-amber-800",
  published: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

const STATUS_LABELS: Record<BuilderWebsiteStatus, string> = {
  draft: "Draft",
  published: "Published",
};

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatUpdatedDate(iso: string): string {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? "-" : SHORT_DATE.format(parsed);
}

/**
 * Reusable card displaying a website's name, URL slug, Draft/Published status,
 * last updated timestamp, and Edit / Preview / Publish / Delete actions.
 */
export function WebsiteCard({
  website,
  canEdit,
  busy,
  onPreview,
  onTogglePublish,
  onDelete,
}: WebsiteCardProps) {
  return (
    <article className="bf-card bf-card-interactive flex flex-col justify-between p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/70 text-white shadow-2xs"
              style={{ backgroundColor: website.themeAccent || "#714B67" }}
            >
              <Globe className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold text-slate-400">
                {website.siteCode}
              </p>
              <h2 className="truncate text-base font-bold text-slate-900">
                {website.name}
              </h2>
              <p className="mt-0.5 truncate font-mono text-xs text-[#714B67]">
                /sites/{website.slug}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              STATUS_BADGE_STYLES[website.status]
            }`}
          >
            {STATUS_LABELS[website.status]}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/75 px-3 py-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>Updated {formatUpdatedDate(website.updatedAt)}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Layers className="h-3.5 w-3.5 text-[#714B67]" />
            <span>
              {website.sections.length}{" "}
              {website.sections.length === 1 ? "section" : "sections"}
            </span>
          </span>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href={`/websites/${website.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#714B67]/35 hover:bg-[#F7F1F5] hover:text-[#714B67]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit</span>
          </Link>

          <button
            type="button"
            onClick={() => onPreview(website)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#714B67]/35 hover:bg-[#F7F1F5] hover:text-[#714B67]"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview</span>
          </button>

          {website.status === "published" && (
            <Link
              href={`/sites/${website.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
            >
              <ExternalLink className="h-3 w-3" />
              <span>Live</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {canEdit && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onTogglePublish(website)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                website.status === "published"
                  ? "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  : "bg-emerald-600 text-white hover:bg-emerald-700"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {website.status === "published" ? "Unpublish" : "Publish"}
              </span>
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete(website)}
              aria-label={`Delete ${website.name}`}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1.5 text-xs font-semibold text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
