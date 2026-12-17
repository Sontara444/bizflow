"use client";

import Link from "next/link";
import { Edit3, ExternalLink, X } from "lucide-react";
import type { BuilderWebsiteDTO } from "@/modules/website-builder/builder-website.types";

interface WebsitePreviewModalProps {
  website: BuilderWebsiteDTO | null;
  onClose: () => void;
}

/**
 * Interactive preview modal rendering the website's live persisted sections.
 */
export function WebsitePreviewModal({
  website,
  onClose,
}: WebsitePreviewModalProps) {
  if (!website) return null;

  const accent = website.themeAccent || "#714B67";

  return (
    <div
      className="bf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="website-preview-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Browser Chrome */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </div>
            <div className="truncate rounded-md border border-slate-200 bg-white px-3 py-1 font-mono text-xs text-slate-600">
              /sites/{website.slug}
            </div>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                website.status === "published"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {website.status === "published" ? "Published" : "Draft"}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Rendered Website Sections */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6 sm:p-8">
          <header className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span
              id="website-preview-title"
              className="text-sm font-bold text-slate-900"
            >
              {website.name}
            </span>
            <span className="text-xs text-slate-400">
              {website.sections.length} section(s)
            </span>
          </header>

          {website.sections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              No sections added yet. Open the editor to compose page blocks.
            </div>
          ) : (
            website.sections.map((section) => {
              if (section.type === "hero") {
                return (
                  <section
                    key={section.id}
                    className="rounded-2xl p-6 text-white sm:p-8"
                    style={{ backgroundColor: accent }}
                  >
                    <h2 className="text-2xl font-bold tracking-tight">
                      {section.heading}
                    </h2>
                    {section.body && (
                      <p className="mt-2 max-w-xl text-sm text-white/90">
                        {section.body}
                      </p>
                    )}
                    {section.ctaLabel && (
                      <span className="mt-4 inline-flex rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-900">
                        {section.ctaLabel}
                      </span>
                    )}
                  </section>
                );
              }

              if (section.type === "cta") {
                return (
                  <section
                    key={section.id}
                    className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:flex-row sm:items-center"
                  >
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {section.heading}
                      </h3>
                      {section.body && (
                        <p className="mt-1 text-xs text-slate-600">
                          {section.body}
                        </p>
                      )}
                    </div>
                    {section.ctaLabel && (
                      <span
                        className="shrink-0 rounded-lg px-4 py-2 text-xs font-semibold text-white"
                        style={{ backgroundColor: accent }}
                      >
                        {section.ctaLabel}
                      </span>
                    )}
                  </section>
                );
              }

              return (
                <section
                  key={section.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5"
                >
                  <h3 className="text-base font-bold text-slate-900">
                    {section.heading}
                  </h3>
                  {section.body && (
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                      {section.body}
                    </p>
                  )}
                </section>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
          {website.status === "published" && (
            <Link
              href={`/sites/${website.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open Live URL</span>
            </Link>
          )}
          <Link
            href={`/websites/${website.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#714B67]/35 hover:text-[#714B67]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Open Page Editor</span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#714B67] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5E3D55]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
