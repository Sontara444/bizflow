import {
  FileText,
  Handshake,
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Warehouse,
} from "lucide-react";
import type { ErpNavItem } from "@/types/navigation";

/**
 * Central navigation and module registry shared by the Sidebar, Navbar, and module placeholders.
 */
export const ERP_NAV_ITEMS: ErpNavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    description:
      "Executive overview of revenue, sales pipeline, inventory health, and pending invoices.",
    plannedFeatures: [
      "Real-time revenue and invoice payment KPIs",
      "Open CRM deals and conversion funnel summary",
      "Low-stock alerts and recent operational activity",
    ],
  },
  {
    id: "crm",
    label: "CRM",
    href: "/crm",
    icon: Handshake,
    description:
      "Track leads and opportunities from initial inquiry through qualification to won customer conversion.",
    plannedFeatures: [
      "Visual pipeline stages (New, Qualified, Proposal, Won, Lost)",
      "Lead contact notes and follow-up history",
      "One-click conversion from won deal to Customer & Quotation",
    ],
  },
  {
    id: "sales",
    label: "Sales",
    href: "/sales",
    icon: ShoppingCart,
    description:
      "Manage customer quotations and confirmed sales orders connected to live inventory availability.",
    plannedFeatures: [
      "Sequential order numbering (e.g., SO-0001)",
      "Dynamic product line items with unit price snapshots",
      "Atomic stock reservation upon order confirmation",
    ],
  },
  {
    id: "products",
    label: "Products",
    href: "/products",
    icon: Package,
    description:
      "Maintain the master catalog of SKUs, categories, selling prices, costs, and reorder thresholds.",
    plannedFeatures: [
      "Unique SKU catalog with pricing and cost tracking",
      "Category organization and active/archived statuses",
      "Minimum reorder level configuration per product",
    ],
  },
  {
    id: "inventory",
    label: "Inventory",
    href: "/inventory",
    icon: Warehouse,
    description:
      "Monitor on-hand, reserved, and available stock levels alongside an immutable stock movement ledger.",
    plannedFeatures: [
      "Live On Hand, Reserved, and Available stock counters",
      "Manual stock restocks and warehouse adjustments",
      "Complete audit trail of every stock movement",
    ],
  },
  {
    id: "invoices",
    label: "Invoices",
    href: "/invoices",
    icon: FileText,
    description:
      "Generate customer invoices from sales orders, track due dates, and record partial or full payments.",
    plannedFeatures: [
      "Sequential invoice numbering (e.g., INV-0001)",
      "Status lifecycle (Draft, Sent, Partial, Paid, Overdue)",
      "Payment ledger with automatic balance reconciliation",
    ],
  },
  {
    id: "employees",
    label: "Employees",
    href: "/employees",
    icon: Users,
    description:
      "Manage staff profiles, departments, and role-based access control across BizFlow modules.",
    plannedFeatures: [
      "Staff directory with department and job title records",
      "Role assignments (Admin, Sales, Warehouse, Accountant)",
      "Activity ownership across leads, orders, and payments",
    ],
  },
];

/**
 * Resolves the active navigation item matching the current pathname.
 */
export function getActiveNavItem(pathname: string): ErpNavItem | undefined {
  return ERP_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
}
