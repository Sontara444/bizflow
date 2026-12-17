"use client";

import { useState, type FormEvent } from "react";
import { Globe, X } from "lucide-react";
import { slugifyWebsiteName } from "@/modules/website-builder/builder-website.types";

interface CreateWebsiteModalProps {
  open: boolean;
  existingSlugs: string[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (values: { name: string; slug: string }) => Promise<void>;
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Modal form asking for Website Name and URL slug before creating a Draft website in MongoDB.
 */
export function CreateWebsiteModal({
  open,
  existingSlugs,
  submitting,
  onClose,
  onSubmit,
}: CreateWebsiteModalProps) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleNameChange(nextName: string) {
    setName(nextName);
    setError(null);
    if (!slugTouched) {
      setSlug(slugifyWebsiteName(nextName));
    }
  }

  function handleSlugChange(nextSlug: string) {
    setSlugTouched(true);
    setError(null);
    setSlug(
      nextSlug
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+/, "")
    );
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanSlug = slug.trim().replace(/-+$/g, "");

    if (cleanName.length < 2) {
      setError("Website name must be at least 2 characters.");
      return;
    }
    if (!SLUG_PATTERN.test(cleanSlug)) {
      setError(
        "Slug may contain only lowercase letters, numbers, and hyphens (e.g., acme-store)."
      );
      return;
    }
    if (existingSlugs.includes(cleanSlug)) {
      setError(`Slug "/${cleanSlug}" is already assigned to another website.`);
      return;
    }

    await onSubmit({ name: cleanName, slug: cleanSlug });
  }

  return (
    <div
      className="bf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="website-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="bf-icon-badge h-9 w-9 rounded-lg">
              <Globe className="h-4 w-4" />
            </div>
            <h2
              id="website-modal-title"
              className="text-base font-bold text-slate-900"
            >
              Create Website
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="website-name-input"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Website Name *
            </label>
            <input
              id="website-name-input"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g., Acme Enterprise Portal"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#714B67]"
            />
          </div>

          <div>
            <label
              htmlFor="website-slug-input"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Website Slug / URL *
            </label>
            <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-[#714B67]">
              <span className="border-r border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">
                /sites/
              </span>
              <input
                id="website-slug-input"
                type="text"
                required
                maxLength={80}
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                placeholder="acme-portal"
                className="w-full px-3 py-2 font-mono text-sm text-slate-900 outline-none"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Creates a Draft site in MongoDB with a customizable Hero section.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#714B67] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#5E3D55] disabled:opacity-50"
            >
              {submitting ? "Creating..." : "Create Website"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
