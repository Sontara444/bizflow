import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { markInvoiceSent } from "@/modules/invoices/invoice.service";

export async function POST(
  _request: NextRequest,
  ctx: RouteContext<"/api/invoices/[id]/send">
) {
  const auth = await requireRole(["admin", "accountant", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    const invoice = await markInvoiceSent(id);
    return NextResponse.json({ invoice });
  } catch (error) {
    return handleApiError(error);
  }
}
