import { Suspense } from "react";
import type { Metadata } from "next";
import { EmployeesDirectory } from "@/components/employees/EmployeesDirectory";
import { getWorkspaceUser } from "@/lib/auth";
import { listEmployees } from "@/modules/employees/employee.service";
import { listLeaveRequests } from "@/modules/employees/leave.service";

export const metadata: Metadata = {
  title: "HR & Employees",
};

async function EmployeesContent() {
  const user = await getWorkspaceUser();

  const [employees, leaves] = await Promise.all([
    listEmployees(),
    listLeaveRequests(),
  ]);
  return (
    <EmployeesDirectory
      currentUser={user}
      initialEmployees={employees}
      initialLeaves={leaves}
    />
  );
}

function EmployeesSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={<EmployeesSkeleton />}>
      <EmployeesContent />
    </Suspense>
  );
}
