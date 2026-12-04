import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { updateSalesOrderSchema } from "@/modules/sales/sales.schema";
import {
  deleteSalesOrder,
  updateQuotation,
} from "@/modules/sales/sales.service";

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/sales/orders/[id]">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const input = updateSalesOrderSchema.parse(body);
    const order = await updateQuotation(id, input);

    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/sales/orders/[id]">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    await deleteSalesOrder(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
