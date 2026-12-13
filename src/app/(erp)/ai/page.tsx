import { Suspense } from "react";
import type { Metadata } from "next";
import { AiWorkspace } from "@/components/ai/AiWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { getAiWorkspaceData } from "@/modules/ai/ai.service";

export const metadata: Metadata = {
  title: "AI Copilot",
};

async function AiContent() {
  const user = await getWorkspaceUser();
  const data = await getAiWorkspaceData();

  return (
    <AiWorkspace
      currentUser={user}
      initialSnapshot={data.snapshot}
      initialSessions={data.sessions}
      hasExternalLlm={data.hasExternalLlm}
    />
  );
}

function AiSkeleton() {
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

export default function AiPage() {
  return (
    <Suspense fallback={<AiSkeleton />}>
      <AiContent />
    </Suspense>
  );
}
