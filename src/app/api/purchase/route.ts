import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import {
  listPurchaseOrders,
  listVendors,
} from "@/modules/purchase/purchase.service";

export async function GET() {
  await connection();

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
