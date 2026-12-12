import { Suspense } from "react";
import type { Metadata } from "next";
import { SignWorkspace } from "@/components/sign/SignWorkspace";
import { getWorkspaceUser } from "@/lib/auth";
import { listCustomers } from "@/modules/crm/crm.service";
import { listDocuments } from "@/modules/documents/document.service";
import { listSignatureRequests } from "@/modules/sign/sign.service";

export const metadata: Metadata = {
  title: "Sign",
};

async function SignContent() {
  const user = await getWorkspaceUser();

  const [requests, customers, documents] = await Promise.all([
    listSignatureRequests(),
    listCustomers(),
    listDocuments(),
  ]);

  return (
    <SignWorkspace
      currentUser={user}
      initialRequests={requests}
      customers={customers}
      documents={documents}
    />
  );
}

function SignSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
      <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function SignPage() {
  return (
    <Suspense fallback={<SignSkeleton />}>
      <SignContent />
    </Suspense>
  );
}
