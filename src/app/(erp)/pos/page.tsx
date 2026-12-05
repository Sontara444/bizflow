import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PosWorkspace } from "@/components/pos/PosWorkspace";
import { getCurrentUser } from "@/lib/auth";
import { listPosOrders, listPosSessions } from "@/modules/pos/pos.service";
import { listProducts } from "@/modules/products/product.service";

export const metadata: Metadata = {
  title: "Point of Sale",
};

async function PosContent() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [sessions, orders, products] = await Promise.all([
    listPosSessions(),
    listPosOrders(),
    listProducts({ activeOnly: true }),
  ]);

  return (
    <PosWorkspace
      currentUser={user}
      initialSessions={sessions}
      initialOrders={orders}
      initialProducts={products}
    />
  );
}

function PosSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-14 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-7" />
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-5" />
      </div>
    </div>
  );
}

export default function PosPage() {
  return (
    <Suspense fallback={<PosSkeleton />}>
      <PosContent />
    </Suspense>
  );
}
