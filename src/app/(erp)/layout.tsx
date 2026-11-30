import type { ReactNode } from "react";
import { ErpShell } from "@/components/layout/ErpShell";

export default function ErpLayout({ children }: { children: ReactNode }) {
  return <ErpShell>{children}</ErpShell>;
}
