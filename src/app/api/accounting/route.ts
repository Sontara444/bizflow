import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import {
  listAccounts,
  listBankTransactions,
  listVendorBills,
} from "@/modules/accounting/accounting.service";
import { listInvoices } from "@/modules/invoices/invoice.service";

export async function GET() {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const [invoices, vendorBills, bankTransactions, accounts] =
      await Promise.all([
        listInvoices(),
        listVendorBills(),
        listBankTransactions(),
        listAccounts(),
      ]);

    return NextResponse.json({
      invoices,
      vendorBills,
      bankTransactions,
      accounts,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
