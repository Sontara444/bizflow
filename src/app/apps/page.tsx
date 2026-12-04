import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUp } from "lucide-react";
import { BizFlowHubFooter } from "@/components/home/BizFlowHubFooter";
import { BizFlowHubHeader } from "@/components/home/BizFlowHubHeader";
import {
  BIZFLOW_APP_CATEGORIES,
  BizFlowCatalogCard,
} from "@/components/home/BizFlowAppCatalog";

export const metadata: Metadata = {
  title: "All Apps",
  description:
    "Explore the complete BizFlow ERP suite organized by Website, Sales, Finance, Inventory & Manufacturing, Human Resources, Marketing, Services, Productivity, and Customization.",
};

export default function AppsDirectoryPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <BizFlowHubHeader activePath="/apps" />

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-12 pb-20 sm:px-6 sm:pt-16">
        {/* Hero Headline matching "One need, one app." */}
        <h1 className="font-hand text-5xl font-bold tracking-tight text-slate-900 sm:text-6xl">
          <span>One </span>
          <span className="relative inline-block">
            <span>need</span>
            <svg
              viewBox="0 0 120 14"
              fill="none"
              aria-hidden="true"
              className="absolute -bottom-1 left-0 w-full text-sky-400"
            >
              <path
                d="M3 10C38 4 82 3 117 8"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span>, one </span>
          <span className="relative inline-block">
            <span>app.</span>
            <svg
              viewBox="0 0 110 14"
              fill="none"
              aria-hidden="true"
              className="absolute -bottom-1 left-0 w-full text-sky-400"
            >
              <path
                d="M3 10C36 4 76 3 107 8"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
              />
            </svg>
          </span>
        </h1>

        {/* Categorized Sections */}
        <div className="mt-12 space-y-12">
          {BIZFLOW_APP_CATEGORIES.map((category) => (
            <section
              key={category.title}
              id={category.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}
            >
              <h2 className="font-hand text-3xl font-bold text-slate-900">
                {category.title}
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {category.apps.map((app) => (
                  <BizFlowCatalogCard key={app.name} app={app} />
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* Bottom CTA Section matching "Unleash your growth potential" */}
        <section
          id="cta"
          className="relative mt-24 flex flex-col items-center text-center"
        >
          <div className="relative inline-block px-8 py-4">
            {/* Decorative Amber Sparks */}
            <svg
              viewBox="0 0 360 120"
              fill="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full text-amber-400"
            >
              <path
                d="M38 28L56 38M28 52L46 52M38 76L54 68"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M312 30L298 42M328 52L308 54M314 78L298 68"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M110 14L118 28M178 8L178 24M246 14L236 28"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>

            <h2 className="font-hand relative text-4xl leading-tight font-bold text-slate-900 sm:text-5xl">
              <span className="block">Unleash</span>
              <span>your </span>
              <span className="text-[#00C4A7]">growth potential</span>
            </h2>
          </div>

          <Link
            href="/dashboard"
            className="mt-4 rounded-md bg-[#714B67] px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5e3d55]"
          >
            Start now - It&apos;s free
          </Link>

          <div className="mt-4 flex flex-col items-center gap-1 text-xs text-slate-500">
            <ArrowUp className="h-4 w-4 text-[#00C4A7]" />
            <span>No credit card required</span>
            <span>Instant workspace access</span>
          </div>
        </section>
      </main>

      <BizFlowHubFooter />
    </div>
  );
}
