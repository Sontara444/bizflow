import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { ErpShell } from "@/components/layout/ErpShell";
import { getCurrentUser } from "@/lib/auth";

async function AuthenticatedErpShell({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return <ErpShell user={user}>{children}</ErpShell>;
}

function ErpLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
        <span className="text-sm font-medium text-slate-600">
          Loading BizFlow workspace...
        </span>
      </div>
    </div>
  );
}

export default function ErpLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ErpLoadingFallback />}>
      <AuthenticatedErpShell>{children}</AuthenticatedErpShell>
    </Suspense>
  );
}
