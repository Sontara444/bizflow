import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth, requireRole } from "@/lib/auth";
import { createPurchaseOrderSchema } from "@/modules/purchase/purchase.schema";
import {
  createPurchaseOrder,
  listPurchaseOrders,
} from "@/modules/purchase/purchase.service";

export async function GET() {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const orders = await listPurchaseOrders();
    return NextResponse.json({ orders });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "warehouse", "accountant"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createPurchaseOrderSchema.parse(body);
    const order = await createPurchaseOrder(input, auth.user.id);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
