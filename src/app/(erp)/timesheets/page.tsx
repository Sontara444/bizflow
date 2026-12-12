import { Suspense } from "react";
import type { Metadata } from "next";
import { TimesheetsWorkspace } from "@/components/timesheets/TimesheetsWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { listEmployees } from "@/modules/employees/employee.service";
import { listProjects, listTasks } from "@/modules/projects/project.service";
import { listTimesheets } from "@/modules/timesheets/timesheet.service";

export const metadata: Metadata = {
  title: "Timesheets",
};

async function TimesheetsContent() {
  const user = await getWorkspaceUser();

  const [entries, projects, tasks, employees] = await Promise.all([
    listTimesheets(),
    listProjects(),
    listTasks(),
    listEmployees(),
  ]);

  const defaultWorkDate = new Date().toISOString().slice(0, 10);

  return (
    <TimesheetsWorkspace
      currentUser={user}
      initialEntries={entries}
      projects={projects}
      tasks={tasks}
      employees={employees.filter((e) => e.isActive)}
      defaultWorkDate={defaultWorkDate}
    />
  );
}

function TimesheetsSkeleton() {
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

export default function TimesheetsPage() {
  return (
    <Suspense fallback={<TimesheetsSkeleton />}>
      <TimesheetsContent />
    </Suspense>
  );
}
