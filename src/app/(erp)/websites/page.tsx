import { Suspense } from "react";
import type { Metadata } from "next";
import { WebsitesDashboard } from "@/components/website-builder/WebsitesDashboard";
import { getWorkspaceUser } from "@/lib/auth";
import { listBuilderWebsites } from "@/modules/website-builder/builder-website.service";

export const metadata: Metadata = {
  title: "Websites",
};

async function WebsitesContent() {
  const user = await getWorkspaceUser();
  const websites = await listBuilderWebsites();

  return <WebsitesDashboard currentUser={user} initialWebsites={websites} />;
}

function WebsitesSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function WebsitesPage() {
  return (
    <Suspense fallback={<WebsitesSkeleton />}>
      <WebsitesContent />
    </Suspense>
  );
}
