import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { transitionSalesOrderSchema } from "@/modules/sales/sales.schema";
import {
  cancelSalesOrder,
  confirmSalesOrder,
  fulfillSalesOrder,
} from "@/modules/sales/sales.service";

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/sales/orders/[id]/transition">
) {
  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const { action } = transitionSalesOrderSchema.parse(body);

    const allowedRoles =
      action === "fulfill"
        ? (["admin", "warehouse"] as const)
        : (["admin", "sales"] as const);

    const auth = await requireRole(allowedRoles);
    if (auth.errorResponse) {
      return auth.errorResponse;
    }

    const order =
      action === "confirm"
        ? await confirmSalesOrder(id, auth.user.id)
        : action === "fulfill"
          ? await fulfillSalesOrder(id, auth.user.id)
          : await cancelSalesOrder(id, auth.user.id);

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
