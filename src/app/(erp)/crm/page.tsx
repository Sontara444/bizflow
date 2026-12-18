import { Suspense } from "react";
import type { Metadata } from "next";
import { CrmWorkspace } from "@/components/crm/CrmWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { parseCrmUrlSearchParams } from "@/modules/crm/crm-filters";
import { listCustomers, listLeads } from "@/modules/crm/crm.service";
import { listEmployees } from "@/modules/employees/employee.service";

export const metadata: Metadata = {
  title: "CRM",
};

async function CrmContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getWorkspaceUser();
  const rawParams = await searchParams;
  const initialFilters = parseCrmUrlSearchParams(rawParams);

  const minRevNum = initialFilters.minRevenueDollars
    ? Number(initialFilters.minRevenueDollars)
    : undefined;
  const maxRevNum = initialFilters.maxRevenueDollars
    ? Number(initialFilters.maxRevenueDollars)
    : undefined;
  const minProbNum = initialFilters.minProbability
    ? Number(initialFilters.minProbability)
    : undefined;
  const maxProbNum = initialFilters.maxProbability
    ? Number(initialFilters.maxProbability)
    : undefined;

  const [leads, customers, employees] = await Promise.all([
    listLeads({
      search: initialFilters.search.trim() || undefined,
      stage: initialFilters.stage,
      priority: initialFilters.priority,
      assignedToId: initialFilters.assignedToId,
      customerId: initialFilters.customerId,
      closingFrom: initialFilters.closingFrom || undefined,
      closingTo: initialFilters.closingTo || undefined,
      minRevenueCents:
        minRevNum !== undefined && Number.isFinite(minRevNum)
          ? Math.round(minRevNum * 100)
          : undefined,
      maxRevenueCents:
        maxRevNum !== undefined && Number.isFinite(maxRevNum)
          ? Math.round(maxRevNum * 100)
          : undefined,
      minProbability:
        minProbNum !== undefined && Number.isFinite(minProbNum)
          ? minProbNum
          : undefined,
      maxProbability:
        maxProbNum !== undefined && Number.isFinite(maxProbNum)
          ? maxProbNum
          : undefined,
      activityStatus: initialFilters.activityStatus,
      sortBy: initialFilters.sortBy,
    }),
    listCustomers(),
    listEmployees(),
  ]);

  return (
    <CrmWorkspace
      currentUser={user}
      initialLeads={leads}
      initialCustomers={customers}
      employees={employees}
      initialFilters={initialFilters}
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

export default function CrmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<CrmSkeleton />}>
      <CrmContent searchParams={searchParams} />
    </Suspense>
  );
}
