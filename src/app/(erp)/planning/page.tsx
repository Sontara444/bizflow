import { Suspense } from "react";
import type { Metadata } from "next";
import { PlanningWorkspace } from "@/components/planning/PlanningWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { listEmployees } from "@/modules/employees/employee.service";
import { listLeaveRequests } from "@/modules/employees/leave.service";
import { listShifts } from "@/modules/planning/planning.service";
import { listProjects } from "@/modules/projects/project.service";

export const metadata: Metadata = {
  title: "Planning",
};

function computeCurrentMondayUtcIso(): string {
  const now = new Date();
  const dayOfWeek = now.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  now.setUTCDate(now.getUTCDate() + diffToMonday);
  return now.toISOString().slice(0, 10);
}

async function PlanningContent() {
  const user = await getWorkspaceUser();

  const [shifts, employees, projects, leaves] = await Promise.all([
    listShifts(),
    listEmployees(),
    listProjects(),
    listLeaveRequests(),
  ]);

  const initialWeekStartIso = computeCurrentMondayUtcIso();

  return (
    <PlanningWorkspace
      currentUser={user}
      initialShifts={shifts}
      employees={employees.filter((e) => e.isActive)}
      projects={projects}
      approvedLeaves={leaves.filter((lv) => lv.status === "approved")}
      initialWeekStartIso={initialWeekStartIso}
    />
  );
}

function PlanningSkeleton() {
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

export default function PlanningPage() {
  return (
    <Suspense fallback={<PlanningSkeleton />}>
      <PlanningContent />
    </Suspense>
  );
}
