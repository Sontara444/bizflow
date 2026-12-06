import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SubscriptionsWorkspace } from "@/components/subscriptions/SubscriptionsWorkspace";
import { getCurrentUser } from "@/lib/auth";
import { listCustomers } from "@/modules/crm/crm.service";
import { listProducts } from "@/modules/products/product.service";
import { listSubscriptions } from "@/modules/subscriptions/subscription.service";

export const metadata: Metadata = {
  title: "Subscriptions",
};

async function SubscriptionsContent() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [subscriptions, customers, products] = await Promise.all([
    listSubscriptions(),
    listCustomers(),
    listProducts(),
  ]);

  return (
    <SubscriptionsWorkspace
      currentUser={user}
      initialSubscriptions={subscriptions}
      customers={customers}
      products={products}
    />
  );
}

function SubscriptionsSkeleton() {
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

export default function SubscriptionsPage() {
  return (
    <Suspense fallback={<SubscriptionsSkeleton />}>
      <SubscriptionsContent />
    </Suspense>
  );
}
