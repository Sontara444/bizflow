import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/ui/ModulePlaceholder";

export const metadata: Metadata = {
  title: "CRM",
};

export default function CrmPage() {
  return <ModulePlaceholder moduleId="crm" />;
}
