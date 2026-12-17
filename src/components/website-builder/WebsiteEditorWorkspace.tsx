"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Globe,
  Plus,
  Save,
  Shield,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { WorkspaceUser } from "@/modules/employees/employee.types";
import {
  BUILDER_SECTION_LABELS,
  BUILDER_SECTION_TYPES,
  type BuilderSectionDTO,
  type BuilderSectionType,
  type BuilderWebsiteDTO,
} from "@/modules/website-builder/builder-website.types";

interface WebsiteEditorWorkspaceProps {
  currentUser: WorkspaceUser;
  initialWebsite: BuilderWebsiteDTO;
}

const ACCENT_PRESETS = [
  "#714B67",
  "#0284C7",
  "#0D9488",
  "#4F46E5",
  "#B45309",
];

/**
 * Interactive Website Builder Page & Section Editor (`/websites/[id]`) with
 * ordered page blocks, live side-by-side preview, Save, and Publish transitions.
 */
export function WebsiteEditorWorkspace({
  currentUser,
  initialWebsite,
}: WebsiteEditorWorkspaceProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;

  const [website, setWebsite] = useState<BuilderWebsiteDTO>(initialWebsite);
  const [name, setName] = useState(initialWebsite.name);
  const [slug, setSlug] = useState(initialWebsite.slug);
  const [themeAccent, setThemeAccent] = useState(
    initialWebsite.themeAccent || "#714B67"
  );
  const [sections, setSections] = useState<BuilderSectionDTO[]>(
    initialWebsite.sections
  );
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  function addSection(type: BuilderSectionType) {
    if (!canEdit) return;
    const nextOrder = sections.length;
    const defaults: Record<
      BuilderSectionType,
      { heading: string; body: string; ctaLabel: string }
    > = {
      hero: {
        heading: `${name || "BizFlow"} Overview`,
        body: "Showcase your value proposition with a bold top banner.",
        ctaLabel: "Get Started",
      },
      features: {
        heading: "Why Customers Choose Us",
        body: "Fast fulfillment · Transparent pricing · Live inventory visibility",
        ctaLabel: "",
      },
      text: {
        heading: "About Our Business",
        body: "Share company mission, delivery commitments, and customer support details.",
        ctaLabel: "",
      },
      cta: {
        heading: "Ready to place an order?",
        body: "Visit our live online catalog or contact sales today.",
        ctaLabel: "Open Storefront",
      },
    };
    const preset = defaults[type];
    setSections((prev) => [
      ...prev,
      {
        id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type,
        heading: preset.heading,
        body: preset.body,
        ctaLabel: preset.ctaLabel,
        ctaHref: "/shop",
        order: nextOrder,
      },
    ]);
  }

  function updateSection(id: string, patch: Partial<BuilderSectionDTO>) {
    setSections((prev) =>
      prev.map((sec) => (sec.id === id ? { ...sec, ...patch } : sec))
    );
  }

  function moveSection(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next.map((sec, idx) => ({ ...sec, order: idx }));
    });
  }

  function removeSection(id: string) {
    setSections((prev) =>
      prev.filter((sec) => sec.id !== id).map((sec, idx) => ({ ...sec, order: idx }))
    );
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/websites/${website.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim().toLowerCase(),
          themeAccent,
          sections: sections.map((sec, idx) => ({ ...sec, order: idx })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save website changes");
      }
      setWebsite(data.website);
      setSections(data.website.sections);
      toast.success(`Saved "${data.website.name}"`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save changes"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish() {
    if (!canEdit) return;
    const action = website.status === "published" ? "unpublish" : "publish";
    setPublishing(true);
    try {
      const res = await fetch(`/api/websites/${website.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to change publish status");
      }
      setWebsite(data.website);
      toast.success(
        action === "publish"
          ? `Published at /sites/${data.website.slug}`
          : "Moved website to Draft"
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update publish status"
      );
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="bf-card px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/websites"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#714B67]/35 hover:text-[#714B67]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Websites</span>
            </Link>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900">
                  {website.name}
                </h1>
                <span className="font-mono text-xs text-slate-400">
                  {website.siteCode}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    website.status === "published"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  {website.status === "published" ? "Published" : "Draft"}
                </span>
              </div>
              <p className="font-mono text-xs text-[#714B67]">
                /sites/{slug || website.slug}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {website.status === "published" && (
              <Link
                href={`/sites/${website.slug}`}
                target="_blank"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>View Live Site</span>
              </Link>
            )}

            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={handleTogglePublish}
                  disabled={publishing}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    website.status === "published"
                      ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {publishing
                      ? "Updating..."
                      : website.status === "published"
                        ? "Unpublish"
                        : "Publish Site"}
                  </span>
                </button>

                <button
                  type="submit"
                  form="website-editor-form"
                  disabled={saving}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#714B67] px-4 text-xs font-semibold text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? "Saving..." : "Save Changes"}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {currentUser.isGuest && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#714B67]" />
            <span>
              Viewing Website Editor in <strong>Guest Preview</strong> mode. Sign in to edit sections or publish changes.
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

      {/* Split Editor + Live Preview */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: Site Settings & Ordered Sections */}
        <form
          id="website-editor-form"
          onSubmit={handleSave}
          className="space-y-4"
        >
          <div className="bf-card space-y-4 p-5">
            <h2 className="text-sm font-bold text-slate-900">Site Settings</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Website Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  disabled={!canEdit}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#714B67] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  URL Slug
                </label>
                <input
                  type="text"
                  required
                  disabled={!canEdit}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-[#714B67] disabled:bg-slate-50"
                />
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Theme Accent Color
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setThemeAccent(hex)}
                    aria-label={`Select accent color ${hex}`}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      themeAccent === hex
                        ? "scale-110 border-slate-900"
                        : "border-transparent"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="bf-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Page Sections ({sections.length})
              </h2>
              {canEdit && (
                <div className="flex flex-wrap gap-1.5">
                  {BUILDER_SECTION_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => addSection(type)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#714B67]/35 hover:text-[#714B67]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{BUILDER_SECTION_LABELS[type]}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {sections.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                Add a section block above to build your page content.
              </p>
            ) : (
              <div className="space-y-3">
                {sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-[#F7F1F5] px-2 py-0.5 text-[11px] font-semibold text-[#714B67]">
                        {BUILDER_SECTION_LABELS[sec.type]} #{idx + 1}
                      </span>

                      {canEdit && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveSection(idx, -1)}
                            disabled={idx === 0}
                            title="Move up"
                            className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSection(idx, 1)}
                            disabled={idx === sections.length - 1}
                            title="Move down"
                            className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSection(sec.id)}
                            title="Remove section"
                            className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <input
                      type="text"
                      required
                      disabled={!canEdit}
                      value={sec.heading}
                      onChange={(e) =>
                        updateSection(sec.id, { heading: e.target.value })
                      }
                      placeholder="Section heading..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-[#714B67]"
                    />

                    <textarea
                      rows={2}
                      disabled={!canEdit}
                      value={sec.body}
                      onChange={(e) =>
                        updateSection(sec.id, { body: e.target.value })
                      }
                      placeholder="Section copy..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-[#714B67]"
                    />

                    {(sec.type === "hero" || sec.type === "cta") && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={sec.ctaLabel}
                          onChange={(e) =>
                            updateSection(sec.id, { ctaLabel: e.target.value })
                          }
                          placeholder="CTA button label"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-[#714B67]"
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={sec.ctaHref}
                          onChange={(e) =>
                            updateSection(sec.id, { ctaHref: e.target.value })
                          }
                          placeholder="/shop"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-700 outline-none focus:border-[#714B67]"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>

        {/* Right: Live Page Canvas Preview */}
        <aside className="bf-card h-fit overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#714B67]" />
              <span className="text-xs font-semibold text-slate-700">
                Live Canvas Preview
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              /sites/{slug || website.slug}
            </span>
          </div>

          <div className="space-y-4 p-5">
            {sections.map((sec) => {
              if (sec.type === "hero") {
                return (
                  <div
                    key={sec.id}
                    className="rounded-xl p-6 text-white"
                    style={{ backgroundColor: themeAccent }}
                  >
                    <h3 className="text-xl font-bold">{sec.heading}</h3>
                    {sec.body && (
                      <p className="mt-1.5 text-xs text-white/90">{sec.body}</p>
                    )}
                    {sec.ctaLabel && (
                      <span className="mt-3 inline-flex rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-900">
                        {sec.ctaLabel}
                      </span>
                    )}
                  </div>
                );
              }
              if (sec.type === "cta") {
                return (
                  <div
                    key={sec.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        {sec.heading}
                      </h4>
                      <p className="text-xs text-slate-600">{sec.body}</p>
                    </div>
                    {sec.ctaLabel && (
                      <span
                        className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: themeAccent }}
                      >
                        {sec.ctaLabel}
                      </span>
                    )}
                  </div>
                );
              }
              return (
                <div
                  key={sec.id}
                  className="rounded-xl border border-slate-200/80 bg-white p-4"
                >
                  <h4 className="text-sm font-bold text-slate-900">
                    {sec.heading}
                  </h4>
                  <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">
                    {sec.body}
                  </p>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
