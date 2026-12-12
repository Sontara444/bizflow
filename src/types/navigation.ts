import type { LucideIcon } from "lucide-react";

export type NavGroup =
  | "Overview"
  | "Sales & CRM"
  | "Supply Chain"
  | "Services"
  | "Productivity"
  | "Administration";

/**
 * Represents a navigation link and module metadata entry in BizFlow ERP.
 */
export interface ErpNavItem {
  id: string;
  label: string;
  href: string;
  group: NavGroup;
  icon: LucideIcon;
  description: string;
  plannedFeatures: string[];
}
