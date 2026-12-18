import { Suspense } from "react";
import type { Metadata } from "next";
import { SalesWorkspace } from "@/components/sales/SalesWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { listCustomers, listLeads } from "@/modules/crm/crm.service";
import { listProducts } from "@/modules/products/product.service";
import { listSalesOrders } from "@/modules/sales/sales.service";

export const metadata: Metadata = {
  title: "Sales",
};

async function SalesContent({
  searchParams,
}: {
  searchParams: Promise<{
    customerId?: string;
    leadId?: string;
    orderId?: string;
  }>;
}) {
  const user = await getWorkspaceUser();

  const [
    { customerId, leadId, orderId },
    orders,
    customers,
    wonLeads,
    products,
  ] = await Promise.all([
    searchParams,
    listSalesOrders(),
    listCustomers(),
    listLeads({ stage: "won" }),
    listProducts(),
  ]);

  return (
    <SalesWorkspace
      currentUser={user}
      initialOrders={orders}
      customers={customers}
      wonLeads={wonLeads}
      products={products}
      prefillCustomerId={customerId}
      prefillLeadId={leadId}
      initialSelectedOrderId={orderId}
    />
  );
}

function SalesSkeleton() {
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

export default function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{
    customerId?: string;
    leadId?: string;
    orderId?: string;
  }>;
}) {
  return (
    <Suspense fallback={<SalesSkeleton />}>
      <SalesContent searchParams={searchParams} />
    </Suspense>
  );
}
