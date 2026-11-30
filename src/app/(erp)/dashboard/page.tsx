import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/ui/ModulePlaceholder";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return <ModulePlaceholder moduleId="dashboard" />;
}
