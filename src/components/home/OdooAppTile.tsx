import Link from "next/link";
import type { ReactNode } from "react";

interface OdooAppTileProps {
  label: string;
  href: string;
  icon: ReactNode;
}

/**
 * Odoo-inspired square app launcher tile with elevated white card and label underneath.
 */
export function OdooAppTile({ label, href, icon }: OdooAppTileProps) {
  return (
    <Link
      href={href}
      className="group flex flex-col items-center gap-3 text-center focus:outline-none"
    >
      <div className="flex h-22 w-22 items-center justify-center rounded-2xl border border-slate-200/70 bg-white shadow-[0_6px_20px_rgba(15,23,42,0.06)] transition-all duration-200 group-hover:-translate-y-1.5 group-hover:border-[#714B67]/25 group-hover:shadow-[0_14px_28px_rgba(113,75,103,0.14)] group-focus-visible:ring-2 group-focus-visible:ring-[#714B67]">
        {icon}
      </div>
      <span className="text-sm font-medium text-slate-700 transition-colors group-hover:text-[#714B67]">
        {label}
      </span>
    </Link>
  );
}
