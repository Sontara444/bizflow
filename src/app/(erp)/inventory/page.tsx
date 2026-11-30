import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InventoryManager } from "@/components/inventory/InventoryManager";
import { getCurrentUser } from "@/lib/auth";
import { listStockMovements } from "@/modules/inventory/inventory.service";
import { listProducts } from "@/modules/products/product.service";

export const metadata: Metadata = {
  title: "Inventory",
};

async function InventoryContent() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [products, movements] = await Promise.all([
    listProducts(),
    listStockMovements({ limit: 100 }),
  ]);

  return (
    <InventoryManager
      currentUser={user}
      initialProducts={products}
      initialMovements={movements}
    />
  );
}

function InventorySkeleton() {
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
      <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<InventorySkeleton />}>
      <InventoryContent />
    </Suspense>
  );
}
