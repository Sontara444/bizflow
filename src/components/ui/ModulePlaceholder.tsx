import Link from "next/link";
import { ArrowRight, CheckCircle2, Layers } from "lucide-react";
import { ERP_NAV_ITEMS } from "@/config/navigation";

interface ModulePlaceholderProps {
  moduleId: string;
}

/**
 * Reusable placeholder view for ERP modules during the foundation phase.
 */
export function ModulePlaceholder({ moduleId }: ModulePlaceholderProps) {
  const moduleInfo = ERP_NAV_ITEMS.find((item) => item.id === moduleId);

  if (!moduleInfo) {
    return null;
  }

  const Icon = moduleInfo.icon;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Icon className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-semibold text-slate-900">
                  {moduleInfo.label}
                </h2>
                <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                  Foundation Ready
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-600">
                {moduleInfo.description}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-6">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Layers className="h-4 w-4 text-slate-400" />
            Planned Scope
          </h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            {moduleInfo.plannedFeatures.map((feature) => (
              <li
                key={feature}
                className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5 text-sm text-slate-700"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-3 text-xs text-slate-500">
          <span>
            Route: <code className="font-mono text-slate-700">{moduleInfo.href}</code>
          </span>
          {moduleInfo.id !== "dashboard" && (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>Back to Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
