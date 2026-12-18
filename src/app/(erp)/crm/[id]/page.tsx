import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OpportunityDetailView } from "@/components/crm/OpportunityDetailView";
import { getWorkspaceUser } from "@/lib/auth";
import {
  getLeadById,
  listCustomers,
  listLeadActivities,
} from "@/modules/crm/crm.service";
import { listEmployees } from "@/modules/employees/employee.service";

export const metadata: Metadata = {
  title: "Opportunity Details",
};

function formatLocalYmd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatLocalHm(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

async function OpportunityDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getWorkspaceUser();
  const { id } = await params;

  let lead;
  let activities;
  let employees;
  let customers;

  try {
    [lead, activities, employees, customers] = await Promise.all([
      getLeadById(id),
      listLeadActivities(id),
      listEmployees(),
      listCustomers(),
    ]);
  } catch {
    notFound();
  }

  const now = new Date();
  return (
    <OpportunityDetailView
      currentUser={user}
      initialLead={lead}
      initialActivities={activities}
      employees={employees}
      customers={customers}
      serverTodayYmd={formatLocalYmd(now)}
      serverNowHm={formatLocalHm(now)}
    />
  );
}

function OpportunityDetailSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-14 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-7" />
        <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-5" />
      </div>
    </div>
  );
}

export default function OpportunityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<OpportunityDetailSkeleton />}>
      <OpportunityDetailContent params={params} />
    </Suspense>
  );
}
