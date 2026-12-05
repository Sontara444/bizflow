import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth, requireRole } from "@/lib/auth";
import { createPosOrderSchema } from "@/modules/pos/pos.schema";
import { createPosOrder, listPosOrders } from "@/modules/pos/pos.service";

export async function GET(request: Request) {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId") ?? undefined;
    const orders = await listPosOrders(sessionId);
    return NextResponse.json({ orders });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createPosOrderSchema.parse(body);
    const order = await createPosOrder(input, auth.user.id);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
