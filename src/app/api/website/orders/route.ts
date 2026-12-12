import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { listStorefrontOrders } from "@/modules/website/website.service";

export async function GET() {
  await connection();

  try {
    const orders = await listStorefrontOrders();
    return NextResponse.json({ orders });
  } catch (error) {
    return handleApiError(error);
  }
}
