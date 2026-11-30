import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InvoicesWorkspace } from "@/components/invoices/InvoicesWorkspace";
import { getCurrentUser } from "@/lib/auth";
import { listInvoices } from "@/modules/invoices/invoice.service";
import { listSalesOrders } from "@/modules/sales/sales.service";

export const metadata: Metadata = {
  title: "Invoices",
};

async function InvoicesContent({
  searchParams,
}: {
  searchParams: Promise<{ salesOrderId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [{ salesOrderId }, invoices, allOrders] = await Promise.all([
    searchParams,
    listInvoices(),
    listSalesOrders(),
  ]);

  const billableOrders = allOrders.filter(
    (order) => order.status === "confirmed" || order.status === "fulfilled"
  );

  return (
    <InvoicesWorkspace
      currentUser={user}
      initialInvoices={invoices}
      billableOrders={billableOrders}
      prefillSalesOrderId={salesOrderId}
    />
  );
}

function InvoicesSkeleton() {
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

export default function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ salesOrderId?: string }>;
}) {
  return (
    <Suspense fallback={<InvoicesSkeleton />}>
      <InvoicesContent searchParams={searchParams} />
    </Suspense>
  );
}
