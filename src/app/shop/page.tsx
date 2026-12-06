import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { PublicStorefront } from "@/components/website/PublicStorefront";
import { listProducts } from "@/modules/products/product.service";
import { listWebsitePages } from "@/modules/website/website.service";

export const metadata: Metadata = {
  title: "Online Storefront | BizFlow ERP",
};

async function StorefrontContent({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await connection();
  const params = await searchParams;

  const [pages, products] = await Promise.all([
    listWebsitePages({ publishedOnly: true }),
    listProducts({ activeOnly: true }),
  ]);

  return (
    <PublicStorefront
      pages={pages}
      initialProducts={products}
      initialSlug={params.page}
    />
  );
}

function StorefrontSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="h-14 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}

export default function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <Suspense fallback={<StorefrontSkeleton />}>
      <StorefrontContent searchParams={searchParams} />
    </Suspense>
  );
}
