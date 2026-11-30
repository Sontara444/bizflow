import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/ui/ModulePlaceholder";

export const metadata: Metadata = {
  title: "Products",
};

export default function ProductsPage() {
  return <ModulePlaceholder moduleId="products" />;
}
