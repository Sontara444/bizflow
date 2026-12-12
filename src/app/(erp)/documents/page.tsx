import { Suspense } from "react";
import type { Metadata } from "next";
import { DocumentsWorkspace } from "@/components/documents/DocumentsWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { listCustomers } from "@/modules/crm/crm.service";
import { listDocuments } from "@/modules/documents/document.service";
import { listProjects } from "@/modules/projects/project.service";

export const metadata: Metadata = {
  title: "Documents",
};

async function DocumentsContent() {
  const user = await getWorkspaceUser();

  const [documents, projects, customers] = await Promise.all([
    listDocuments(),
    listProjects(),
    listCustomers(),
  ]);

  return (
    <DocumentsWorkspace
      currentUser={user}
      initialDocuments={documents}
      projects={projects}
      customers={customers}
    />
  );
}

function DocumentsSkeleton() {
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

export default function DocumentsPage() {
  return (
    <Suspense fallback={<DocumentsSkeleton />}>
      <DocumentsContent />
    </Suspense>
  );
}
