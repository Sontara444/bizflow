"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function AppErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("BizFlow Error:", error);
  }, [error]);

  const message =
    error instanceof Error
      ? error.message
      : "An unexpected error occurred while loading BizFlow.";

  const isAtlasWhitelistError =
    message.includes("MongoDB Atlas") || message.includes("whitelisted");

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              {isAtlasWhitelistError
                ? "MongoDB Atlas Connection Blocked"
                : "Unable to load BizFlow Workspace"}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">{message}</p>
            {isAtlasWhitelistError && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                Open <strong>MongoDB Atlas &rarr; Security &rarr; Network Access</strong>{" "}
                and whitelist your current IP address (or{" "}
                <code className="font-mono">0.0.0.0/0</code> for development),
                then click <strong>Try Again</strong>.
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Go to Sign In
          </Link>
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs hover:bg-indigo-700"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
        </div>
      </div>
    </div>
  );
}
