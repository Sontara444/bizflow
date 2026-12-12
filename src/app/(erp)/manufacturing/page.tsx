import { Suspense } from "react";
import type { Metadata } from "next";
import { ManufacturingWorkspace } from "@/components/manufacturing/ManufacturingWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import {
  listBoms,
  listManufacturingOrders,
} from "@/modules/manufacturing/manufacturing.service";
import { listProducts } from "@/modules/products/product.service";

export const metadata: Metadata = {
  title: "Manufacturing",
};

async function ManufacturingContent() {
  const user = await getWorkspaceUser();

  const [orders, boms, products] = await Promise.all([
    listManufacturingOrders(),
    listBoms(),
    listProducts(),
  ]);

  return (
    <ManufacturingWorkspace
      currentUser={user}
      initialOrders={orders}
      initialBoms={boms}
      products={products}
    />
  );
}

function ManufacturingSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-12 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="h-14 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function ManufacturingPage() {
  return (
    <Suspense fallback={<ManufacturingSkeleton />}>
      <ManufacturingContent />
    </Suspense>
  );
}
