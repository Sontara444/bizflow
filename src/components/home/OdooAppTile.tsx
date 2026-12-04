import Link from "next/link";
import type { ReactNode } from "react";

interface OdooAppTileProps {
  label: string;
  href?: string;
  icon: ReactNode;
}

/**
 * Odoo-inspired square app launcher tile showing only a colorful icon inside
 * a white rounded card and the app name underneath. Active apps navigate via Link;
 * upcoming apps render as clean display-only placeholders.
 */
export function OdooAppTile({ label, href, icon }: OdooAppTileProps) {
  const cardClasses =
    "flex h-20 w-20 items-center justify-center rounded-2xl border border-slate-200/70 bg-white shadow-[0_6px_20px_rgba(15,23,42,0.06)] transition-colors sm:h-22 sm:w-22";

  if (href) {
    return (
      <Link
        href={href}
        className="group flex flex-col items-center gap-2.5 text-center focus:outline-none"
      >
        <div
          className={`${cardClasses} group-hover:border-[#714B67]/35 group-hover:shadow-[0_8px_24px_rgba(113,75,103,0.12)] group-focus-visible:ring-2 group-focus-visible:ring-[#714B67]`}
        >
          {icon}
        </div>
        <span className="text-[13px] font-medium text-slate-700 transition-colors group-hover:text-[#714B67]">
          {label}
        </span>
      </Link>
    );
  }

  return (
    <div className="flex cursor-default flex-col items-center gap-2.5 text-center select-none">
      <div className={cardClasses}>{icon}</div>
      <span className="text-[13px] font-medium text-slate-700">{label}</span>
    </div>
  );
}
