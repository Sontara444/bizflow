import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { listStorefrontOrders } from "@/modules/website/website.service";

export async function GET() {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const orders = await listStorefrontOrders();
    return NextResponse.json({ orders });
  } catch (error) {
    return handleApiError(error);
  }
}
