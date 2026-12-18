import { revalidatePath } from "next/cache";
import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { ServiceError } from "@/lib/errors";
import { updateSalesOrderSchema } from "@/modules/sales/sales.schema";
import {
  deleteSalesOrder,
  getSalesOrderById,
  updateQuotation,
} from "@/modules/sales/sales.service";

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/sales/orders/[id]">
) {
  await connection();

  try {
    const { id } = await ctx.params;
    const order = await getSalesOrderById(id);
    if (!order) {
      throw new ServiceError("Sales order not found.", 404);
    }
    return NextResponse.json(
      { order },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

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

    revalidatePath("/sales");
    revalidatePath("/crm");
    revalidatePath(`/crm/customers/${order.customerId}`);
    if (order.leadId) {
      revalidatePath(`/crm/${order.leadId}`);
    }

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
    const { leadId, customerId } = await deleteSalesOrder(id);

    revalidatePath("/sales");
    revalidatePath("/crm");
    revalidatePath(`/crm/customers/${customerId}`);
    if (leadId) {
      revalidatePath(`/crm/${leadId}`);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
