import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProductsCatalog } from "@/components/products/ProductsCatalog";
import { getCurrentUser } from "@/lib/auth";
import { listProducts } from "@/modules/products/product.service";

export const metadata: Metadata = {
  title: "Products",
};

async function ProductsContent() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const products = await listProducts();
  return <ProductsCatalog currentUser={user} initialProducts={products} />;
}

function ProductsSkeleton() {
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

export default function ProductsPage() {
  return (
    <Suspense fallback={<ProductsSkeleton />}>
      <ProductsContent />
    </Suspense>
  );
}
