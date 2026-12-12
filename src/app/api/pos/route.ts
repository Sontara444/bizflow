import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { listPosOrders, listPosSessions } from "@/modules/pos/pos.service";

export async function GET() {
  await connection();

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
