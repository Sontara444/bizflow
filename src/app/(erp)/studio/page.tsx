import { Suspense } from "react";
import type { Metadata } from "next";
import { StudioWorkspace } from "@/components/studio/StudioWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { listStudioWorkspace } from "@/modules/studio/studio.service";

export const metadata: Metadata = {
  title: "Studio",
};

async function StudioContent() {
  const user = await getWorkspaceUser();
  const data = await listStudioWorkspace();

  return (
    <StudioWorkspace
      currentUser={user}
      initialFields={data.fields}
      initialAutomations={data.automations}
    />
  );
}

function StudioSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
      <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <StudioContent />
    </Suspense>
  );
}
