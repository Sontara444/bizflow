import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import {
  listBoms,
  listManufacturingOrders,
} from "@/modules/manufacturing/manufacturing.service";

export async function GET() {
  await connection();

  try {
    const [orders, boms] = await Promise.all([
      listManufacturingOrders(),
      listBoms(),
    ]);
    return NextResponse.json({ orders, boms });
  } catch (error) {
    return handleApiError(error);
  }
}
