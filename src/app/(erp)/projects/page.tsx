import { Suspense } from "react";
import type { Metadata } from "next";
import { ProjectsWorkspace } from "@/components/projects/ProjectsWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { listCustomers } from "@/modules/crm/crm.service";
import { listEmployees } from "@/modules/employees/employee.service";
import { listProjects, listTasks } from "@/modules/projects/project.service";

export const metadata: Metadata = {
  title: "Projects",
};

async function ProjectsContent() {
  const user = await getWorkspaceUser();

  const [projects, tasks, customers, employees] = await Promise.all([
    listProjects(),
    listTasks(),
    listCustomers(),
    listEmployees(),
  ]);

  return (
    <ProjectsWorkspace
      currentUser={user}
      initialProjects={projects}
      initialTasks={tasks}
      customers={customers}
      employees={employees.filter((e) => e.isActive)}
    />
  );
}

function ProjectsSkeleton() {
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

export default function ProjectsPage() {
  return (
    <Suspense fallback={<ProjectsSkeleton />}>
      <ProjectsContent />
    </Suspense>
  );
}
