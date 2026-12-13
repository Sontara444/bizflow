/**
 * Pure slug-to-route map for all shipped ERP modules so HTTP requests to
 * `/apps/<slug>` redirect cleanly at the proxy layer with HTTP 307 instead
 * of streaming a placeholder page or hitting 404.
 */
export const LIVE_APP_SLUG_REDIRECTS: Record<string, string> = {
  dashboard: "/dashboard",
  crm: "/crm",
  sales: "/sales",
  products: "/products",
  ecommerce: "/products",
  "e-commerce": "/products",
  shop: "/shop",
  inventory: "/inventory",
  purchase: "/purchase",
  manufacturing: "/manufacturing",
  pos: "/pos",
  "point-of-sale": "/pos",
  website: "/website",
  subscriptions: "/subscriptions",
  subscription: "/subscriptions",
  helpdesk: "/helpdesk",
  project: "/projects",
  projects: "/projects",
  timesheet: "/timesheets",
  timesheets: "/timesheets",
  planning: "/planning",
  documents: "/documents",
  document: "/documents",
  knowledge: "/knowledge",
  sign: "/sign",
  discuss: "/discuss",
  marketing: "/marketing",
  "email-marketing": "/marketing",
  ai: "/ai",
  studio: "/studio",
  invoicing: "/invoices",
  invoices: "/invoices",
  accounting: "/accounting",
  hr: "/employees",
  employees: "/employees",
};

export function resolveLiveAppRedirect(pathname: string): string | null {
  if (!pathname.startsWith("/apps/")) {
    return null;
  }
  const slug = pathname.slice("/apps/".length).split("/")[0]?.toLowerCase().trim();
  if (!slug) {
    return null;
  }
  return LIVE_APP_SLUG_REDIRECTS[slug] ?? null;
}
