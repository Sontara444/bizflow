import type { LucideIcon } from "lucide-react";

/**
 * Represents a navigation link and module metadata entry in BizFlow ERP.
 */
export interface ErpNavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
  plannedFeatures: string[];
}
