import { revalidatePath } from "next/cache";
import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { updateCustomerSchema } from "@/modules/crm/crm.schema";
import {
  deleteCustomer,
  getCustomerDetailById,
  updateCustomer,
} from "@/modules/crm/crm.service";
import { listSalesOrders } from "@/modules/sales/sales.service";

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/crm/customers/[id]">
) {
  await connection();

  try {
    const { id } = await ctx.params;
    const detail = await getCustomerDetailById(id);
    const salesOrders = await listSalesOrders({ customerId: id });
    return NextResponse.json(
      { ...detail, salesOrders },
      {
        headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
      }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/crm/customers/[id]">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const input = updateCustomerSchema.parse(body);
    const customer = await updateCustomer(id, input);

    revalidatePath("/crm");
    revalidatePath(`/crm/customers/${id}`);
    return NextResponse.json({ customer });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/crm/customers/[id]">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    await deleteCustomer(id);

    revalidatePath("/crm");
    revalidatePath(`/crm/customers/${id}`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
