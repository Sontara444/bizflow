import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import {
  listPurchaseOrders,
  listVendors,
} from "@/modules/purchase/purchase.service";

export async function GET() {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const [orders, vendors] = await Promise.all([
      listPurchaseOrders(),
      listVendors(),
    ]);
    return NextResponse.json({ orders, vendors });
  } catch (error) {
    return handleApiError(error);
  }
}
