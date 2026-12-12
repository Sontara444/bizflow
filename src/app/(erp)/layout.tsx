import { Suspense, type ReactNode } from "react";
import { ErpShell } from "@/components/layout/ErpShell";
import { getWorkspaceUser } from "@/lib/auth";

async function WorkspaceErpShell({ children }: { children: ReactNode }) {
  const user = await getWorkspaceUser();
  return <ErpShell user={user}>{children}</ErpShell>;
}

function ErpLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F7FB]">
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200/75 bg-white px-5 py-3 shadow-xs">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#714B67] border-t-transparent" />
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
      <WorkspaceErpShell>{children}</WorkspaceErpShell>
    </Suspense>
  );
}
