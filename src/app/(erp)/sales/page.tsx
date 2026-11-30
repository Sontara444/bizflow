import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/ui/ModulePlaceholder";

export const metadata: Metadata = {
  title: "Sales",
};

export default function SalesPage() {
  return <ModulePlaceholder moduleId="sales" />;
}
