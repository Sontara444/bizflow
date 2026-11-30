import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/ui/ModulePlaceholder";

export const metadata: Metadata = {
  title: "Invoices",
};

export default function InvoicesPage() {
  return <ModulePlaceholder moduleId="invoices" />;
}
