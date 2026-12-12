import { Suspense } from "react";
import type { Metadata } from "next";
import { KnowledgeWorkspace } from "@/components/knowledge/KnowledgeWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { listDocuments } from "@/modules/documents/document.service";
import { listArticles } from "@/modules/knowledge/knowledge.service";
import { listProjects } from "@/modules/projects/project.service";

export const metadata: Metadata = {
  title: "Knowledge",
};

async function KnowledgeContent() {
  const user = await getWorkspaceUser();

  const [articles, projects, documents] = await Promise.all([
    listArticles(),
    listProjects(),
    listDocuments(),
  ]);

  return (
    <KnowledgeWorkspace
      currentUser={user}
      initialArticles={articles}
      projects={projects}
      documents={documents}
    />
  );
}

function KnowledgeSkeleton() {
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

export default function KnowledgePage() {
  return (
    <Suspense fallback={<KnowledgeSkeleton />}>
      <KnowledgeContent />
    </Suspense>
  );
}
