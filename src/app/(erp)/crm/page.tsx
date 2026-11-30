import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CrmWorkspace } from "@/components/crm/CrmWorkspace";
import { getCurrentUser } from "@/lib/auth";
import { listCustomers, listLeads } from "@/modules/crm/crm.service";
import { listEmployees } from "@/modules/employees/employee.service";

export const metadata: Metadata = {
  title: "CRM",
};

async function CrmContent() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [leads, customers, employees] = await Promise.all([
    listLeads(),
    listCustomers(),
    listEmployees(),
  ]);

  return (
    <CrmWorkspace
      currentUser={user}
      initialLeads={leads}
      initialCustomers={customers}
      employees={employees}
    />
  );
}

function CrmSkeleton() {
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
      <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function CrmPage() {
  return (
    <Suspense fallback={<CrmSkeleton />}>
      <CrmContent />
    </Suspense>
  );
}
