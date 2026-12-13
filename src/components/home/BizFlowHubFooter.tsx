import Link from "next/link";
import { Globe } from "lucide-react";

const CORE_APP_LINKS = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "CRM", href: "/crm" },
  { label: "Sales", href: "/sales" },
  { label: "Accounting", href: "/accounting" },
] as const;

const OPERATIONS_LINKS = [
  { label: "Products", href: "/products" },
  { label: "Inventory", href: "/inventory" },
  { label: "Purchase", href: "/purchase" },
  { label: "Manufacturing", href: "/manufacturing" },
  { label: "Invoicing", href: "/invoices" },
  { label: "Employees", href: "/employees" },
] as const;

const WORKSPACE_LINKS = [
  { label: "App Hub", href: "/" },
  { label: "All Applications", href: "/apps" },
  { label: "Projects & Timesheets", href: "/projects" },
  { label: "Documents & Sign", href: "/documents" },
  { label: "Knowledge & Discuss", href: "/knowledge" },
  { label: "Email Marketing", href: "/marketing" },
  { label: "AI Copilot & Studio", href: "/ai" },
  { label: "Employee Sign In", href: "/login" },
] as const;

const ABOUT_HIGHLIGHTS = [
  "Unified MongoDB Suite",
  "Role-Based Access",
  "Kanban & Journal Views",
  "Real-Time Stock Audit",
] as const;

/**
 * Shared dark footer for the public BizFlow App Hub (`/`) and
 * All Apps directory (`/apps`).
 */
export function BizFlowHubFooter() {
  return (
    <footer id="footer" className="bg-[#22232B] text-slate-300">
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <div className="text-center">
          <Link
            href="/"
            className="inline-block text-2xl font-bold tracking-tight text-white"
          >
            biz<span className="text-slate-400">flow</span>
          </Link>
        </div>

        <div className="mt-10 grid gap-8 text-xs sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold text-white">Core Apps</h3>
              <ul className="mt-2.5 space-y-1.5 text-slate-400">
                {CORE_APP_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="hover:text-white">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-white">Operations</h3>
              <ul className="mt-2.5 space-y-1.5 text-slate-400">
                {OPERATIONS_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="hover:text-white">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-white">Workspace</h3>
            <ul className="mt-2.5 space-y-1.5 text-slate-400">
              {WORKSPACE_LINKS.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-white">About BizFlow</h3>
            <ul className="mt-2.5 space-y-1.5 text-slate-400">
              {ABOUT_HIGHLIGHTS.map((highlight) => (
                <li key={highlight}>{highlight}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 lg:col-span-2">
            <div className="inline-flex items-center gap-2 rounded border border-slate-600/80 bg-[#2C2D37] px-3 py-1.5 text-xs text-slate-200">
              <Globe className="h-3.5 w-3.5 text-slate-400" />
              <span>English</span>
            </div>
            <div className="border-t border-slate-700/70 pt-4 text-xs leading-relaxed text-slate-400">
              <p>
                BizFlow is a modular enterprise business suite uniting CRM,
                Sales, Products, Inventory, Accounting, Invoicing, and HR in one
                workspace.
              </p>
              <p className="mt-2.5">
                Designed for clean workflows, live inventory tracking, and
                integrated customer billing.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[#191A21] py-3.5 text-center text-xs text-slate-400">
        Workspace powered by{" "}
        <span className="font-semibold text-white">bizflow</span>
      </div>
    </footer>
  );
}
