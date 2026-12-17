import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Globe, Sparkles } from "lucide-react";
import { getPublishedBuilderWebsiteBySlug } from "@/modules/website-builder/builder-website.service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return { title: `${slug} | BizFlow Website` };
}

async function PublishedSiteContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const website = await getPublishedBuilderWebsiteBySlug(slug);

  if (!website) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F7FB] px-4 text-center">
        <div className="bf-card max-w-md p-8">
          <div className="bf-icon-badge mx-auto h-12 w-12 rounded-2xl">
            <Globe className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Site Not Published
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            The website <span className="font-mono">/{slug}</span> is currently in Draft status or has not been created yet.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              href="/websites"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#714B67] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5E3D55]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Open Websites Builder</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const accent = website.themeAccent || "#714B67";

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: accent }}
            >
              <Globe className="h-4 w-4" />
            </span>
            <span className="font-bold tracking-tight text-slate-900">
              {website.name}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <Link
              href="/shop"
              className="font-semibold text-slate-600 hover:text-[#714B67]"
            >
              Storefront
            </Link>
            <Link
              href="/websites"
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:border-[#714B67]/35 hover:text-[#714B67]"
            >
              Builder Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        {website.sections.map((section) => {
          if (section.type === "hero") {
            return (
              <section
                key={section.id}
                className="rounded-3xl p-8 text-white shadow-sm sm:p-12"
                style={{ backgroundColor: accent }}
              >
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{website.name}</span>
                </span>
                <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
                  {section.heading}
                </h1>
                {section.body && (
                  <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/90">
                    {section.body}
                  </p>
                )}
                {section.ctaLabel && (
                  <Link
                    href={section.ctaHref || "/shop"}
                    className="mt-7 inline-flex rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 shadow-xs transition-transform hover:-translate-y-0.5"
                  >
                    {section.ctaLabel}
                  </Link>
                )}
              </section>
            );
          }

          if (section.type === "features") {
            const parts = section.body
              .split("·")
              .map((s) => s.trim())
              .filter(Boolean);
            return (
              <section key={section.id} className="space-y-4">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  {section.heading}
                </h2>
                <div className="grid gap-4 sm:grid-cols-3">
                  {(parts.length > 0 ? parts : [section.body]).map(
                    (feat, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-slate-200 bg-[#F8F9FB] p-5 text-sm font-medium text-slate-700"
                      >
                        {feat}
                      </div>
                    )
                  )}
                </div>
              </section>
            );
          }

          if (section.type === "cta") {
            return (
              <section
                key={section.id}
                className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-slate-200 bg-[#F7F8FA] p-8 sm:flex-row sm:items-center"
              >
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">
                    {section.heading}
                  </h2>
                  {section.body && (
                    <p className="mt-1.5 text-sm text-slate-600">
                      {section.body}
                    </p>
                  )}
                </div>
                {section.ctaLabel && (
                  <Link
                    href={section.ctaHref || "/shop"}
                    className="shrink-0 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-xs"
                    style={{ backgroundColor: accent }}
                  >
                    {section.ctaLabel}
                  </Link>
                )}
              </section>
            );
          }

          return (
            <section
              key={section.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8"
            >
              <h2 className="text-xl font-bold text-slate-900">
                {section.heading}
              </h2>
              {section.body && (
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                  {section.body}
                </p>
              )}
            </section>
          );
        })}
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500">
        Powered by BizFlow ERP Website Builder
      </footer>
    </div>
  );
}

function SiteSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
      <div className="h-64 animate-pulse rounded-3xl bg-slate-100" />
    </div>
  );
}

export default function PublishedSitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<SiteSkeleton />}>
      <PublishedSiteContent params={params} />
    </Suspense>
  );
}
