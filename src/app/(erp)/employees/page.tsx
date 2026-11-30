import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EmployeesDirectory } from "@/components/employees/EmployeesDirectory";
import { getCurrentUser } from "@/lib/auth";
import { listEmployees } from "@/modules/employees/employee.service";

export const metadata: Metadata = {
  title: "Employees",
};

async function EmployeesContent() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const employees = await listEmployees();
  return <EmployeesDirectory currentUser={user} initialEmployees={employees} />;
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
