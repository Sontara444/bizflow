import { Suspense } from "react";
import type { Metadata } from "next";
import { SalesWorkspace } from "@/components/sales/SalesWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { listCustomers, listLeads } from "@/modules/crm/crm.service";
import { listProducts } from "@/modules/products/product.service";
import { parseSalesUrlSearchParams } from "@/modules/sales/sales-filters";
import { listSalesOrders } from "@/modules/sales/sales.service";

export const metadata: Metadata = {
  title: "Sales",
};

async function SalesContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getWorkspaceUser();
  const rawParams = await searchParams;
  const initialFilters = parseSalesUrlSearchParams(rawParams);

  const customerId =
    typeof rawParams.customerId === "string" ? rawParams.customerId : undefined;
  const leadId =
    typeof rawParams.leadId === "string" ? rawParams.leadId : undefined;
  const orderId =
    typeof rawParams.orderId === "string" ? rawParams.orderId : undefined;

  const [orders, customers, wonLeads, products] = await Promise.all([
    listSalesOrders({
      search: initialFilters.search.trim() || undefined,
      status: initialFilters.status,
      customerId:
        initialFilters.customerFilterId !== "all"
          ? initialFilters.customerFilterId
          : undefined,
      dateFrom: initialFilters.dateFrom || undefined,
      dateTo: initialFilters.dateTo || undefined,
      sortBy: initialFilters.sortBy,
    }),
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
      initialFilters={initialFilters}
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
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<SalesSkeleton />}>
      <SalesContent searchParams={searchParams} />
    </Suspense>
  );
}
