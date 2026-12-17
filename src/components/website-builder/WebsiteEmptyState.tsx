"use client";

import { Globe, Plus } from "lucide-react";

interface WebsiteEmptyStateProps {
  onCreateClick: () => void;
}

/**
 * Clean empty-state prompt displayed on the Websites dashboard when no sites exist yet.
 */
export function WebsiteEmptyState({ onCreateClick }: WebsiteEmptyStateProps) {
  return (
    <div className="bf-card flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="bf-icon-badge flex h-14 w-14 items-center justify-center rounded-2xl text-[#714B67]">
        <Globe className="h-7 w-7" />
      </div>

      <h2 className="mt-4 text-lg font-bold tracking-tight text-slate-900">
        No websites created yet
      </h2>

      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
        Launch your first company portal, landing site, or online storefront shell inside BizFlow ERP. Configure a name and custom URL slug to get started.
      </p>

      <button
        type="button"
        onClick={onCreateClick}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#714B67] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_2px_8px_rgba(113,75,103,0.22)] transition-colors hover:bg-[#5E3D55]"
      >
        <Plus className="h-4 w-4" />
        <span>Create Website</span>
      </button>
    </div>
  );
}
