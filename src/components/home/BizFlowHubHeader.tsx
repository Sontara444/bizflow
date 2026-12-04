import Link from "next/link";
import { ChevronDown, User } from "lucide-react";

interface BizFlowHubHeaderProps {
  activePath?: "/" | "/apps";
}

const HUB_NAV_LINKS = [
  { label: "Apps", href: "/apps" },
  { label: "Industries", href: "/apps#website" },
  { label: "Community", href: "/apps#footer" },
  { label: "Pricing", href: "/apps#cta" },
  { label: "Help", href: "/apps#footer" },
] as const;

/**
 * Shared public top navigation bar for the BizFlow App Hub (`/`) and
 * View All Apps directory (`/apps`), matching the clean Odoo header layout.
 */
export function BizFlowHubHeader({ activePath = "/" }: BizFlowHubHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center text-2xl font-bold tracking-tight"
        >
          <span className="text-[#714B67]">biz</span>
          <span className="text-slate-400">flow</span>
        </Link>

        <nav
          aria-label="App Hub Navigation"
          className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
        >
          {HUB_NAV_LINKS.map((item) => {
            const isActive =
              item.href === "/apps" && activePath === "/apps";
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`transition-colors hover:text-[#714B67] ${
                  isActive ? "font-semibold text-[#714B67]" : ""
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/apps"
            className={`rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors md:hidden ${
              activePath === "/apps"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            Apps
          </Link>

          <Link
            href="/login"
            aria-label="Sign in"
            title="Sign in"
            className="inline-flex items-center gap-0.5 rounded-md px-2 py-1.5 text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#714B67]"
          >
            <User className="h-4 w-4 fill-slate-700 text-slate-700" />
            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
          </Link>

          <Link
            href="/dashboard"
            className="rounded-md bg-[#714B67] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5e3d55]"
          >
            Try it free
          </Link>
        </div>
      </div>
    </header>
  );
}
