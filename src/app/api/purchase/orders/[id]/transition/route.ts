import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { purchaseTransitionSchema } from "@/modules/purchase/purchase.schema";
import { transitionPurchaseOrder } from "@/modules/purchase/purchase.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin", "warehouse", "accountant"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const { action } = purchaseTransitionSchema.parse(body);
    const order = await transitionPurchaseOrder(id, action, auth.user.id);
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}
