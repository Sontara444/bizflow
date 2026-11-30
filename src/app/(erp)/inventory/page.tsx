import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/ui/ModulePlaceholder";

export const metadata: Metadata = {
  title: "Inventory",
};

export default function InventoryPage() {
  return <ModulePlaceholder moduleId="inventory" />;
}
