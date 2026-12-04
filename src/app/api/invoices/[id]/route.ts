import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { updateDraftInvoiceSchema } from "@/modules/invoices/invoice.schema";
import {
  deleteDraftInvoice,
  updateDraftInvoice,
} from "@/modules/invoices/invoice.service";

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/invoices/[id]">
) {
  const auth = await requireRole(["admin", "accountant", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const input = updateDraftInvoiceSchema.parse(body);
    const invoice = await updateDraftInvoice(id, input);

    return NextResponse.json({ invoice });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/invoices/[id]">
) {
  const auth = await requireRole(["admin", "accountant", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    await deleteDraftInvoice(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
