import { revalidatePath } from "next/cache";
import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { createSalesOrderSchema } from "@/modules/sales/sales.schema";
import {
  createQuotation,
  listSalesOrders,
} from "@/modules/sales/sales.service";
import {
  SALES_ORDER_STATUSES,
  type SalesOrderStatus,
} from "@/modules/sales/sales.types";

export async function GET(request: NextRequest) {
  await connection();

  try {
    const search = request.nextUrl.searchParams.get("search") ?? undefined;
    const statusParam = request.nextUrl.searchParams.get("status");
    const status: SalesOrderStatus | "all" =
      statusParam &&
      (SALES_ORDER_STATUSES as readonly string[]).includes(statusParam)
        ? (statusParam as SalesOrderStatus)
        : "all";

    const orders = await listSalesOrders({ search, status });
    return NextResponse.json(
      { orders },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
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
    const input = createSalesOrderSchema.parse(body);
    const order = await createQuotation(input, auth.user.id);

    revalidatePath("/sales");
    revalidatePath("/crm");
    if (order.leadId) {
      revalidatePath(`/crm/${order.leadId}`);
    }

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
