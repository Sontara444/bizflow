import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { createManufacturingOrderSchema } from "@/modules/manufacturing/manufacturing.schema";
import {
  createManufacturingOrder,
  listManufacturingOrders,
} from "@/modules/manufacturing/manufacturing.service";

export async function GET() {
  await connection();

  try {
    const orders = await listManufacturingOrders();
    return NextResponse.json({ orders });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "warehouse"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createManufacturingOrderSchema.parse(body);
    const order = await createManufacturingOrder(input, auth.user.id);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
