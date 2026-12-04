import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HOME_APP_TILES } from "@/components/home/BizFlowAppCatalog";
import { BizFlowHubHeader } from "@/components/home/BizFlowHubHeader";
import { OdooAppTile } from "@/components/home/OdooAppTile";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F3F4F7] text-slate-900">
      {/* Top BizFlow Header */}
      <BizFlowHubHeader activePath="/" />

      {/* Curved Arch Transition into Light Grey Odoo App Hub */}
      <main id="apps" className="relative flex flex-1 flex-col bg-[#F3F4F7] pb-16">
        <div className="w-full overflow-hidden bg-white leading-none">
          <svg
            viewBox="0 0 1440 84"
            preserveAspectRatio="none"
            className="block h-10 w-full sm:h-16"
            aria-hidden="true"
          >
            <path
              d="M0,84 Q720,0 1440,84 L1440,84 L0,84 Z"
              fill="#F3F4F7"
            />
          </svg>
        </div>

        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between px-4 sm:px-6">
          <div>
            {/* Top Status Pill */}
            <div className="-mt-3 flex justify-center sm:-mt-5">
              <Link
                href="/dashboard"
                className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 py-2 text-xs shadow-xs sm:gap-3 sm:px-5 sm:text-sm"
              >
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span className="font-semibold text-slate-800">
                  BizFlow ERP Suite
                </span>
                <span className="hidden text-slate-300 sm:inline">|</span>
                <span className="text-slate-500">
                  Unified Operations Workspace
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#714B67]">
                  Launch <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </div>

            {/* 12-App Odoo-Inspired Responsive Grid (2x6 desktop) */}
            <div className="mx-auto mt-12 grid max-w-4xl grid-cols-2 gap-x-6 gap-y-9 sm:mt-14 sm:grid-cols-3 sm:gap-x-8 sm:gap-y-11 md:grid-cols-4 lg:grid-cols-6">
              {HOME_APP_TILES.map((app) => (
                <OdooAppTile
                  key={app.id}
                  label={app.label}
                  href={app.href}
                  icon={app.icon}
                />
              ))}
            </div>
          </div>

          {/* Subtle Bottom Bar with View all Apps Link */}
          <div className="mx-auto mt-14 flex w-full max-w-4xl flex-wrap items-center justify-between gap-4 border-t border-slate-200/70 pt-6 text-sm text-slate-600">
            <span className="font-medium text-slate-500">
              All your business on{" "}
              <span className="font-semibold text-[#714B67]">BizFlow</span>
            </span>

            <Link
              href="/apps"
              className="inline-flex items-center gap-2 font-semibold text-[#714B67] transition-colors hover:text-[#5e3d55]"
            >
              <span>View all Apps</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
