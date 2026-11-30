import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/ui/ModulePlaceholder";

export const metadata: Metadata = {
  title: "Employees",
};

export default function EmployeesPage() {
  return <ModulePlaceholder moduleId="employees" />;
}
