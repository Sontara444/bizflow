import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, Layers } from "lucide-react";
import {
  getLiveAppHrefBySlug,
  getPlaceholderAppBySlug,
  HOME_APP_TILES,
  PLACEHOLDER_APPS,
} from "@/components/home/BizFlowAppCatalog";
import { BizFlowHubFooter } from "@/components/home/BizFlowHubFooter";
import { BizFlowHubHeader } from "@/components/home/BizFlowHubHeader";

export function generateStaticParams() {
  return PLACEHOLDER_APPS.map((app) => ({ slug: app.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const liveHref = getLiveAppHrefBySlug(slug);
  if (liveHref) {
    return { title: "Opening Module" };
  }
  const app = getPlaceholderAppBySlug(slug);
  if (!app) {
    return { title: "App Not Found" };
  }
  return {
    title: app.name,
    description: app.description,
  };
}

async function PlaceholderAppContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const liveHref = getLiveAppHrefBySlug(slug);
  if (liveHref) {
    redirect(liveHref);
  }
  const app = getPlaceholderAppBySlug(slug);

  if (!app) {
    notFound();
  }

  return (
    <>
      {/* Selected App Placeholder Card */}
      <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-10">
        <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#714B67]/20 bg-[#F5EFF3]/40 shadow-xs">
            {app.icon}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#F5EFF3] px-2.5 py-0.5 text-xs font-semibold text-[#714B67]">
                {app.category}
              </span>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                Upcoming Module
              </span>
            </div>

            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {app.name}
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              {app.description}
            </p>
          </div>
        </div>

        <div className="mt-8 rounded-xl border border-slate-200/80 bg-[#F8F9FB] p-4 text-sm text-slate-600">
          <div className="flex items-start gap-2.5">
            <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#714B67]" />
            <p>
              <strong>{app.name}</strong> is scheduled for a future release in
              BizFlow ERP. Your existing operational modules (
              <Link
                href="/accounting"
                className="font-medium text-[#714B67] hover:underline"
              >
                Accounting
              </Link>
              ,{" "}
              <Link
                href="/crm"
                className="font-medium text-[#714B67] hover:underline"
              >
                CRM
              </Link>
              ,{" "}
              <Link
                href="/sales"
                className="font-medium text-[#714B67] hover:underline"
              >
                Sales
              </Link>
              ,{" "}
              <Link
                href="/products"
                className="font-medium text-[#714B67] hover:underline"
              >
                Products
              </Link>
              ,{" "}
              <Link
                href="/inventory"
                className="font-medium text-[#714B67] hover:underline"
              >
                Inventory
              </Link>
              ,{" "}
              <Link
                href="/invoices"
                className="font-medium text-[#714B67] hover:underline"
              >
                Invoices
              </Link>
              , and{" "}
              <Link
                href="/employees"
                className="font-medium text-[#714B67] hover:underline"
              >
                Employees
              </Link>
              ) are active and ready to use.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#714B67] px-5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5e3d55]"
          >
            <span>Open Active Workspace</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <span>Return to App Hub</span>
          </Link>
        </div>
      </section>

      {/* App Hub Switcher highlighting the currently selected app */}
      <section className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          BizFlow App Hub
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {HOME_APP_TILES.map((item) => {
            const isSelected = item.id === slug;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isSelected ? "page" : undefined}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? "border-[#714B67] bg-[#714B67] text-white shadow-2xs"
                    : "border-slate-200 bg-[#F8F9FB] text-slate-700 hover:border-[#714B67]/30 hover:bg-white hover:text-[#714B67]"
                }`}
              >
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </section>
    </>
  );
}

function AppPlaceholderSkeleton() {
  return (
    <div className="mt-6 space-y-6">
      <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function PlaceholderAppPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F3F4F7] text-slate-900">
      <BizFlowHubHeader activePath="/apps" />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-10 sm:px-6 sm:py-14">
        {/* Back Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-[#714B67]/30 hover:text-[#714B67]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Apps</span>
          </Link>

          <Link
            href="/apps"
            className="text-sm font-medium text-[#714B67] hover:underline"
          >
            Browse All Apps Directory &rarr;
          </Link>
        </div>

        <Suspense fallback={<AppPlaceholderSkeleton />}>
          <PlaceholderAppContent params={params} />
        </Suspense>
      </main>

      <BizFlowHubFooter />
    </div>
  );
}
