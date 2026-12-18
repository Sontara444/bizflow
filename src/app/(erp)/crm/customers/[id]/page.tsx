import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CustomerDetailView } from "@/components/crm/CustomerDetailView";
import { getWorkspaceUser } from "@/lib/auth";
import {
  getCustomerDetailById,
  listCustomers,
} from "@/modules/crm/crm.service";
import { listEmployees } from "@/modules/employees/employee.service";
import { listSalesOrders } from "@/modules/sales/sales.service";

export const metadata: Metadata = {
  title: "Customer Profile",
};

async function CustomerDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getWorkspaceUser();
  const { id } = await params;

  let detail;
  let customerOrders;
  let employees;
  let allCustomers;

  try {
    [detail, customerOrders, employees, allCustomers] = await Promise.all([
      getCustomerDetailById(id),
      listSalesOrders({ customerId: id }),
      listEmployees(),
      listCustomers(),
    ]);
  } catch {
    notFound();
  }

  return (
    <CustomerDetailView
      currentUser={user}
      initialCustomer={detail.customer}
      initialOpportunities={detail.opportunities}
      initialSalesOrders={customerOrders}
      employees={employees}
      customers={allCustomers}
    />
  );
}

function CustomerDetailSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-14 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-7" />
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-5" />
      </div>
    </div>
  );
}

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<CustomerDetailSkeleton />}>
      <CustomerDetailContent params={params} />
    </Suspense>
  );
}
