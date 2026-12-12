import { Suspense } from "react";
import type { Metadata } from "next";
import { DiscussWorkspace } from "@/components/discuss/DiscussWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import {
  listChannelMessages,
  listChannels,
} from "@/modules/discuss/discuss.service";
import { listDocuments } from "@/modules/documents/document.service";
import { listEmployees } from "@/modules/employees/employee.service";
import { listTickets } from "@/modules/helpdesk/helpdesk.service";
import { listProjects } from "@/modules/projects/project.service";

export const metadata: Metadata = {
  title: "Discuss",
};

async function DiscussContent() {
  const user = await getWorkspaceUser();

  const [channels, employees, projects, documents, tickets] = await Promise.all(
    [
      listChannels(),
      listEmployees(),
      listProjects(),
      listDocuments(),
      listTickets(),
    ]
  );

  const activeChannelId = channels[0]?.id ?? null;
  const messages = activeChannelId
    ? await listChannelMessages(activeChannelId)
    : [];

  return (
    <DiscussWorkspace
      currentUser={user}
      initialChannels={channels}
      initialActiveChannelId={activeChannelId}
      initialMessages={messages}
      employees={employees.filter((e) => e.isActive)}
      projects={projects}
      documents={documents}
      tickets={tickets}
    />
  );
}

function DiscussSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function DiscussPage() {
  return (
    <Suspense fallback={<DiscussSkeleton />}>
      <DiscussContent />
    </Suspense>
  );
}
