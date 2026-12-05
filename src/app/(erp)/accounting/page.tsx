import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountingWorkspace } from "@/components/accounting/AccountingWorkspace";
import { getCurrentUser } from "@/lib/auth";
import {
  listAccounts,
  listBankTransactions,
  listVendorBills,
} from "@/modules/accounting/accounting.service";
import { listInvoices } from "@/modules/invoices/invoice.service";
import { listProducts } from "@/modules/products/product.service";

export const metadata: Metadata = {
  title: "Accounting",
};

async function AccountingContent() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [invoices, vendorBills, bankTransactions, accounts, products] =
    await Promise.all([
      listInvoices(),
      listVendorBills(),
      listBankTransactions(),
      listAccounts(),
      listProducts(),
    ]);

  return (
    <AccountingWorkspace
      currentUser={user}
      initialInvoices={invoices}
      initialVendorBills={vendorBills}
      initialBankTransactions={bankTransactions}
      initialAccounts={accounts}
      products={products}
    />
  );
}

function AccountingSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-12 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="h-14 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="grid gap-4 lg:grid-cols-2">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </div>
  );
}

export default function AccountingPage() {
  return (
    <Suspense fallback={<AccountingSkeleton />}>
      <AccountingContent />
    </Suspense>
  );
}
