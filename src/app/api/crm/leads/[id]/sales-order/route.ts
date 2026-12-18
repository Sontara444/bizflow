import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { convertLeadToSalesOrderSchema } from "@/modules/sales/sales.schema";
import { convertWonLeadToSalesOrder } from "@/modules/sales/sales.service";

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/crm/leads/[id]/sales-order">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;

    let rawBody: unknown = {};
    const text = await request.text();
    if (text.trim()) {
      rawBody = JSON.parse(text);
    }

    const input = convertLeadToSalesOrderSchema.parse(rawBody);
    const result = await convertWonLeadToSalesOrder(id, auth.user.id, input);

    revalidatePath("/crm");
    revalidatePath(`/crm/${id}`);
    revalidatePath(`/crm/customers/${result.order.customerId}`);
    revalidatePath("/sales");

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
