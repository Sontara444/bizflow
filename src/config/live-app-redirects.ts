/**
 * Pure slug-to-route map covering all 24 core BizFlow ERP modules and catalog
 * aliases so HTTP requests to `/apps/<slug>` redirect cleanly at the proxy layer
 * with HTTP 307 directly to the active workspace (or `/apps` directory).
 */
export const LIVE_APP_SLUG_REDIRECTS: Record<string, string> = {
  dashboard: "/dashboard",
  spreadsheets: "/dashboard",
  crm: "/crm",
  phone: "/crm",
  sales: "/sales",
  products: "/products",
  ecommerce: "/products",
  "e-commerce": "/products",
  shop: "/shop",
  inventory: "/inventory",
  quality: "/inventory",
  fleet: "/inventory",
  purchase: "/purchase",
  manufacturing: "/manufacturing",
  plm: "/manufacturing",
  maintenance: "/manufacturing",
  pos: "/pos",
  "point-of-sale": "/pos",
  "internet-of-things": "/pos",
  website: "/website",
  websites: "/websites",
  "website-builder": "/websites",
  blog: "/website",
  subscriptions: "/subscriptions",
  subscription: "/subscriptions",
  rental: "/subscriptions",
  helpdesk: "/helpdesk",
  project: "/projects",
  projects: "/projects",
  timesheet: "/timesheets",
  timesheets: "/timesheets",
  payroll: "/timesheets",
  approvals: "/timesheets",
  planning: "/planning",
  events: "/planning",
  appointments: "/planning",
  documents: "/documents",
  document: "/documents",
  knowledge: "/knowledge",
  elearning: "/knowledge",
  sign: "/sign",
  discuss: "/discuss",
  forum: "/discuss",
  "live-chat": "/discuss",
  marketing: "/marketing",
  "email-marketing": "/marketing",
  "sms-marketing": "/marketing",
  "social-marketing": "/marketing",
  survey: "/marketing",
  ai: "/ai",
  studio: "/studio",
  "marketing-automation": "/studio",
  invoicing: "/invoices",
  invoices: "/invoices",
  accounting: "/accounting",
  expenses: "/accounting",
  esg: "/accounting",
  hr: "/employees",
  employees: "/employees",
  "time-off": "/employees",
  recruitment: "/employees",
  appraisals: "/employees",
  referral: "/employees",
};

export function resolveLiveAppRedirect(pathname: string): string | null {
  if (!pathname.startsWith("/apps/")) {
    return null;
  }
  const slug = pathname.slice("/apps/".length).split("/")[0]?.toLowerCase().trim();
  if (!slug) {
    return null;
  }
  return LIVE_APP_SLUG_REDIRECTS[slug] ?? "/apps";
}
