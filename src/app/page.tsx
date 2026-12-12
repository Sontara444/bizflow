import { BizFlowHubFooter } from "@/components/home/BizFlowHubFooter";
import { BizFlowHubHeader } from "@/components/home/BizFlowHubHeader";
import { OdooInspiredHomepage } from "@/components/home/OdooInspiredHomepage";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <BizFlowHubHeader activePath="/" />
      <main className="flex-1">
        <OdooInspiredHomepage />
      </main>
      <BizFlowHubFooter />
    </div>
  );
}
