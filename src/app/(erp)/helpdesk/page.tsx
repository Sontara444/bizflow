import { Suspense } from "react";
import type { Metadata } from "next";
import { HelpdeskWorkspace } from "@/components/helpdesk/HelpdeskWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { listCustomers } from "@/modules/crm/crm.service";
import { listEmployees } from "@/modules/employees/employee.service";
import { listTickets } from "@/modules/helpdesk/helpdesk.service";
import { listSalesOrders } from "@/modules/sales/sales.service";

export const metadata: Metadata = {
  title: "Helpdesk",
};

async function HelpdeskContent() {
  const user = await getWorkspaceUser();

  const [tickets, customers, salesOrders, employees] = await Promise.all([
    listTickets(),
    listCustomers(),
    listSalesOrders(),
    listEmployees(),
  ]);

  return (
    <HelpdeskWorkspace
      currentUser={user}
      initialTickets={tickets}
      customers={customers}
      salesOrders={salesOrders}
      employees={employees.filter((e) => e.isActive)}
    />
  );
}

function HelpdeskSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-14 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
      <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function HelpdeskPage() {
  return (
    <Suspense fallback={<HelpdeskSkeleton />}>
      <HelpdeskContent />
    </Suspense>
  );
}
