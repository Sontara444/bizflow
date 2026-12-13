import { Suspense } from "react";
import type { Metadata } from "next";
import { MarketingWorkspace } from "@/components/marketing/MarketingWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { listCampaigns } from "@/modules/marketing/marketing.service";

export const metadata: Metadata = {
  title: "Email Marketing",
};

async function MarketingContent() {
  const user = await getWorkspaceUser();
  const data = await listCampaigns();

  return (
    <MarketingWorkspace
      currentUser={user}
      initialCampaigns={data.campaigns}
      audienceSummary={data.audienceSummary}
      sampleContacts={data.sampleContacts}
    />
  );
}

function MarketingSkeleton() {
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

export default function MarketingPage() {
  return (
    <Suspense fallback={<MarketingSkeleton />}>
      <MarketingContent />
    </Suspense>
  );
}
