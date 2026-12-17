import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WebsiteEditorWorkspace } from "@/components/website-builder/WebsiteEditorWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { getBuilderWebsiteById } from "@/modules/website-builder/builder-website.service";

export const metadata: Metadata = {
  title: "Edit Website",
};

async function WebsiteEditorContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getWorkspaceUser();
  const { id } = await params;

  let website;
  try {
    website = await getBuilderWebsiteById(id);
  } catch {
    notFound();
  }

  return (
    <WebsiteEditorWorkspace currentUser={user} initialWebsite={website} />
  );
}

function EditorSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}

export default function WebsiteEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <WebsiteEditorContent params={params} />
    </Suspense>
  );
}
