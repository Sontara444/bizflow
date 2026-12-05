import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { updatePurchaseOrderSchema } from "@/modules/purchase/purchase.schema";
import {
  deletePurchaseOrder,
  updateDraftPurchaseOrder,
} from "@/modules/purchase/purchase.service";

export async function PATCH(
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
    const input = updatePurchaseOrderSchema.parse(body);
    const order = await updateDraftPurchaseOrder(id, input);
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin", "warehouse", "accountant"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    await deletePurchaseOrder(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
