import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth, requireRole } from "@/lib/auth";
import { createInvoiceSchema } from "@/modules/invoices/invoice.schema";
import {
  createInvoiceFromSalesOrder,
  listInvoices,
} from "@/modules/invoices/invoice.service";
import {
  INVOICE_STATUSES,
  type InvoiceStatus,
} from "@/modules/invoices/invoice.types";

export async function GET(request: NextRequest) {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const search = request.nextUrl.searchParams.get("search") ?? undefined;
    const statusParam = request.nextUrl.searchParams.get("status");
    const status: InvoiceStatus | "all" =
      statusParam &&
      (INVOICE_STATUSES as readonly string[]).includes(statusParam)
        ? (statusParam as InvoiceStatus)
        : "all";

    const invoices = await listInvoices({ search, status });
    return NextResponse.json({ invoices });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "accountant", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createInvoiceSchema.parse(body);
    const invoice = await createInvoiceFromSalesOrder(input, auth.user.id);

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
