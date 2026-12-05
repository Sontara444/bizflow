import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PurchaseWorkspace } from "@/components/purchase/PurchaseWorkspace";
import { getCurrentUser } from "@/lib/auth";
import { listProducts } from "@/modules/products/product.service";
import {
  listPurchaseOrders,
  listVendors,
} from "@/modules/purchase/purchase.service";

export const metadata: Metadata = {
  title: "Purchase",
};

async function PurchaseContent() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [orders, vendors, products] = await Promise.all([
    listPurchaseOrders(),
    listVendors(),
    listProducts(),
  ]);

  return (
    <PurchaseWorkspace
      currentUser={user}
      initialOrders={orders}
      initialVendors={vendors}
      products={products}
    />
  );
}

function PurchaseSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-12 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="h-14 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function PurchasePage() {
  return (
    <Suspense fallback={<PurchaseSkeleton />}>
      <PurchaseContent />
    </Suspense>
  );
}
