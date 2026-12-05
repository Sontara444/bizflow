import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { listPosOrders, listPosSessions } from "@/modules/pos/pos.service";

export async function GET() {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const [sessions, orders] = await Promise.all([
      listPosSessions(),
      listPosOrders(),
    ]);
    return NextResponse.json({ sessions, orders });
  } catch (error) {
    return handleApiError(error);
  }
}
