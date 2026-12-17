import {
  BookOpen,
  CalendarRange,
  Clock,
  Factory,
  FileText,
  FolderKanban,
  FolderOpen,
  Globe,
  Handshake,
  LayoutDashboard,
  LayoutTemplate,
  LifeBuoy,
  Mail,
  MessageSquare,
  Package,
  PenTool,
  Percent,
  Repeat,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Users,
  Warehouse,
  Wrench,
} from "lucide-react";
import type { ErpNavItem, NavGroup } from "@/types/navigation";

export const NAV_GROUPS: readonly NavGroup[] = [
  "Overview",
  "Sales & CRM",
  "Supply Chain",
  "Services",
  "Productivity",
  "Administration",
];

/**
 * Central navigation and module registry shared by the Sidebar, Navbar, and quick search.
 */
export const ERP_NAV_ITEMS: ErpNavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    group: "Overview",
    icon: LayoutDashboard,
    description:
      "Executive KPIs across revenue, CRM pipeline, orders, and stock health.",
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
    group: "Sales & CRM",
    icon: Handshake,
    description:
      "Manage leads, pipeline stages, activity notes, and customer conversions.",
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
    group: "Sales & CRM",
    icon: ShoppingCart,
    description:
      "Create quotations and manage sales orders with atomic stock reservation.",
    plannedFeatures: [
      "Sequential order numbering (e.g., SO-0001)",
      "Dynamic product line items with unit price snapshots",
      "Atomic stock reservation upon order confirmation",
    ],
  },
  {
    id: "pos",
    label: "Point of Sale",
    href: "/pos",
    group: "Sales & CRM",
    icon: Store,
    description:
      "Fast counter checkout register with cash/card payments, receipts, and session control.",
    plannedFeatures: [
      "Open and close register shifts with cash float reconciliation",
      "Real-time inventory deduction and receipt printing",
      "Automatic cash and bank journal entries in Accounting",
    ],
  },
  {
    id: "website",
    label: "Website",
    href: "/website",
    group: "Sales & CRM",
    icon: Globe,
    description:
      "Enterprise CMS page builder paired with a live public eCommerce storefront (/shop).",
    plannedFeatures: [
      "Publish/unpublish CMS pages with custom hero & catalog sections",
      "Public storefront synced with live Inventory availability",
      "Direct online checkout creating CRM Customers and Sales Orders",
    ],
  },
  {
    id: "websites",
    label: "Websites",
    href: "/websites",
    group: "Sales & CRM",
    icon: LayoutTemplate,
    description:
      "Multi-site Website Builder dashboard to organize draft and published site projects.",
    plannedFeatures: [
      "Create websites with custom URL slugs and Draft/Published status",
      "Manage multiple site cards with Edit, Preview, and Delete actions",
      "Prepare custom page layouts and publishing workflows",
    ],
  },
  {
    id: "marketing",
    label: "Email Marketing",
    href: "/marketing",
    group: "Sales & CRM",
    icon: Mail,
    description:
      "Compose email campaigns segmented across CRM Customers, Leads & Subscribers with engagement metrics.",
    plannedFeatures: [
      "Live audience segmentation pulled from CRM Customers, Leads & Subscriptions",
      "Campaign templates, scheduling, and 1-click audience dispatch (CMP-XXXX)",
      "Open & click-through rate tracking with recipient snapshots",
    ],
  },
  {
    id: "subscriptions",
    label: "Subscriptions",
    href: "/subscriptions",
    group: "Sales & CRM",
    icon: Repeat,
    description:
      "Manage recurring revenue plans, MRR/ARR analytics, and automated renewal invoicing.",
    plannedFeatures: [
      "Monthly, quarterly, and annual customer subscription plans",
      "Active/Paused/Cancelled contract lifecycle management",
      "One-click renewal invoice generation synced with Invoicing",
    ],
  },
  {
    id: "products",
    label: "Products",
    href: "/products",
    group: "Supply Chain",
    icon: Package,
    description:
      "Master SKU catalog with selling prices, costs, margins, and reorder levels.",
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
    group: "Supply Chain",
    icon: Warehouse,
    description:
      "Track on-hand, reserved, and available stock with an immutable audit ledger.",
    plannedFeatures: [
      "Live On Hand, Reserved, and Available stock counters",
      "Manual stock restocks and warehouse adjustments",
      "Complete audit trail of every stock movement",
    ],
  },
  {
    id: "purchase",
    label: "Purchase",
    href: "/purchase",
    group: "Supply Chain",
    icon: ShoppingBag,
    description:
      "Manage vendor RFQs, purchase orders, stock receipts, and vendor billing.",
    plannedFeatures: [
      "Sequential RFQs and Purchase Orders (PO-XXXX)",
      "One-click inventory receipt logging into Stock Movements",
      "Automated Vendor Bill creation in Accounting",
    ],
  },
  {
    id: "manufacturing",
    label: "Manufacturing",
    href: "/manufacturing",
    group: "Supply Chain",
    icon: Factory,
    description:
      "Manage Bills of Materials and Manufacturing Orders synced with Inventory.",
    plannedFeatures: [
      "Multi-component Bills of Materials (BOM-XXXX)",
      "Component availability check and production lifecycle (MO-XXXX)",
      "Atomic component consumption and finished-goods restock",
    ],
  },
  {
    id: "projects",
    label: "Project",
    href: "/projects",
    group: "Services",
    icon: FolderKanban,
    description:
      "Organize delivery projects, Kanban task boards, progress bars, and customer budgets.",
    plannedFeatures: [
      "Sequential project (PRJ-XXXX) and task (TSK-XXXX) management",
      "Drag-and-drop Kanban task workflow linked to Customers & Employees",
      "Automatic task completion progress & hour estimation",
    ],
  },
  {
    id: "timesheets",
    label: "Timesheets",
    href: "/timesheets",
    group: "Services",
    icon: Clock,
    description:
      "Log employee hours against Projects & Tasks with billable value tracking and approval.",
    plannedFeatures: [
      "Sequential time entries (TS-XXXX) linked to Employees, Projects, and Tasks",
      "Automatic task loggedHours synchronization across Project boards",
      "Billable vs non-billable utilization KPIs and manager approvals",
    ],
  },
  {
    id: "planning",
    label: "Planning",
    href: "/planning",
    group: "Services",
    icon: CalendarRange,
    description:
      "Schedule team shifts and project allocations with automatic HR leave conflict detection.",
    plannedFeatures: [
      "Weekly resource schedule grid and shift assignment board (PLN-XXXX)",
      "Draft vs Published shift workflow with one-click batch publishing",
      "Live overlap detection against approved HR Time Off requests",
    ],
  },
  {
    id: "helpdesk",
    label: "Helpdesk",
    href: "/helpdesk",
    group: "Services",
    icon: LifeBuoy,
    description:
      "Customer support ticket Kanban board with SLA targets, agent assignment, and Sales Order links.",
    plannedFeatures: [
      "Kanban & List pipeline (New, In Progress, Waiting, Resolved)",
      "Priority SLA tracking with automatic breach detection",
      "Comment thread and cross-links to Customers and Sales Orders",
    ],
  },
  {
    id: "documents",
    label: "Documents",
    href: "/documents",
    group: "Productivity",
    icon: FolderOpen,
    description:
      "Centralized file vault to upload, route by folder, tag, verify, and link ERP records.",
    plannedFeatures: [
      "Department folder organization (Finance, HR, Projects, Sales, Ops)",
      "Browser file uploads, notes, and cross-links to Projects & Customers",
      "Inbox -> Verified -> Archived workflow with preview & download",
    ],
  },
  {
    id: "knowledge",
    label: "Knowledge",
    href: "/knowledge",
    group: "Productivity",
    icon: BookOpen,
    description:
      "Internal company wiki, hierarchical playbooks, and SOPs connected to Projects and Documents.",
    plannedFeatures: [
      "Nested parent-child article hierarchy across department spaces",
      "Favorites pinning, markdown authoring, and tag filtering",
      "Direct cross-links to Projects and Document Vault records",
    ],
  },
  {
    id: "sign",
    label: "Sign",
    href: "/sign",
    group: "Productivity",
    icon: PenTool,
    description:
      "Send contracts for electronic signature with interactive canvas pad, audit log, and SHA-256 certificates.",
    plannedFeatures: [
      "Sequential signature envelopes (SIG-XXXX) linked to Customers & Vault Docs",
      "HTML5 drawing canvas and typed electronic signature capture",
      "Tamper-evident SHA-256 certificates and automatic vault document tagging",
    ],
  },
  {
    id: "discuss",
    label: "Discuss",
    href: "/discuss",
    group: "Productivity",
    icon: MessageSquare,
    description:
      "Team chat channels, direct messages, pinned updates, and cross-module ERP record links.",
    plannedFeatures: [
      "Public & private channels plus instant Direct Messages with employees",
      "Attach live Project, Document, or Helpdesk references right in messages",
      "Message pinning and persistent MongoDB channel history",
    ],
  },
  {
    id: "ai",
    label: "AI",
    href: "/ai",
    group: "Productivity",
    icon: Sparkles,
    description:
      "Live MongoDB operational copilot for cashflow, stock alerts, pipeline MRR, and SLA triage.",
    plannedFeatures: [
      "Real-time operational insights across Accounting, Inventory, CRM & Helpdesk",
      "Persisted natural-language sessions (AI-XXXX) with deep-linked module CTAs",
      "1-click export of briefings directly into Knowledge articles & Discuss channels",
    ],
  },
  {
    id: "invoices",
    label: "Invoices",
    href: "/invoices",
    group: "Administration",
    icon: FileText,
    description:
      "Generate customer invoices from sales orders and record installment payments.",
    plannedFeatures: [
      "Sequential invoice numbering (e.g., INV-0001)",
      "Status lifecycle (Draft, Sent, Partial, Paid, Overdue)",
      "Payment ledger with automatic balance reconciliation",
    ],
  },
  {
    id: "accounting",
    label: "Accounting",
    href: "/accounting",
    group: "Administration",
    icon: Percent,
    description:
      "Odoo-style journals dashboard covering Customer Invoices, Vendor Bills, Bank, Cash, and Ledger items.",
    plannedFeatures: [
      "Customer Invoices & Vendor Bills aging charts",
      "Bank & Cash treasury tracking with reconciliation indicators",
      "Double-entry journal lines and profit/tax summaries",
    ],
  },
  {
    id: "employees",
    label: "Employees",
    href: "/employees",
    group: "Administration",
    icon: Users,
    description:
      "Staff directory, departments, active statuses, and role-based permissions.",
    plannedFeatures: [
      "Staff directory with department and job title records",
      "Role assignments (Admin, Sales, Warehouse, Accountant)",
      "Activity ownership across leads, orders, and payments",
    ],
  },
  {
    id: "studio",
    label: "Studio",
    href: "/studio",
    group: "Administration",
    icon: Wrench,
    description:
      "Extend ERP modules with custom x_* fields, interactive form previews, and workflow automations.",
    plannedFeatures: [
      "Custom field definitions (text, number, currency, select) mapped to modules",
      "Live automation triggers evaluating Inventory, Invoices, SLA & HR records",
      "Real-time Form Designer Preview combining core and custom fields",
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
