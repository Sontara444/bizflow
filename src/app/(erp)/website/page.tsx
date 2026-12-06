import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WebsiteWorkspace } from "@/components/website/WebsiteWorkspace";
import { getCurrentUser } from "@/lib/auth";
import { listProducts } from "@/modules/products/product.service";
import {
  listStorefrontOrders,
  listWebsitePages,
} from "@/modules/website/website.service";

export const metadata: Metadata = {
  title: "Website",
};

async function WebsiteContent() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [pages, orders, products] = await Promise.all([
    listWebsitePages({ ensureDefaultsForEmployeeId: user.id }),
    listStorefrontOrders(),
    listProducts({ activeOnly: true }),
  ]);

  return (
    <WebsiteWorkspace
      currentUser={user}
      initialPages={pages}
      initialOrders={orders}
      products={products}
    />
  );
}

function WebsiteSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-14 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
      <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function WebsitePage() {
  return (
    <Suspense fallback={<WebsiteSkeleton />}>
      <WebsiteContent />
    </Suspense>
  );
}
