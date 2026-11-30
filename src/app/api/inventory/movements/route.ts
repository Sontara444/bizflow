import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth, requireRole } from "@/lib/auth";
import { adjustStockSchema } from "@/modules/inventory/inventory.schema";
import {
  adjustStock,
  listStockMovements,
} from "@/modules/inventory/inventory.service";
import {
  STOCK_MOVEMENT_TYPES,
  type StockMovementType,
} from "@/modules/inventory/inventory.types";

export async function GET(request: NextRequest) {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const productId =
      request.nextUrl.searchParams.get("productId") ?? undefined;
    const typeParam = request.nextUrl.searchParams.get("type");
    const type: StockMovementType | "all" =
      typeParam &&
      (STOCK_MOVEMENT_TYPES as readonly string[]).includes(typeParam)
        ? (typeParam as StockMovementType)
        : "all";

    const movements = await listStockMovements({ productId, type });
    return NextResponse.json({ movements });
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
    const input = adjustStockSchema.parse(body);
    const result = await adjustStock(input, auth.user.id);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
