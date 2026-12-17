import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RiStackLine } from "react-icons/ri";

interface AuthCardShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

/**
 * Shared authentication card shell preserving BizFlow ERP typography, colors,
 * background gradient, and navigation back to the App Hub.
 */
export function AuthCardShell({
  title,
  subtitle,
  children,
}: AuthCardShellProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F7FB] bg-[radial-gradient(ellipse_at_top_right,rgba(113,75,103,0.06),transparent_50%)] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-13 w-13 items-center justify-center rounded-2xl border border-[#714B67]/15 bg-[#F7F1F5] text-[#714B67] shadow-xs">
            <RiStackLine className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>

        <div className="rounded-3xl border border-slate-200/75 bg-white/95 p-6 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-8">
          {children}
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-[#714B67]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to BizFlow App Hub</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
