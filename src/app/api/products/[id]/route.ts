import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { updateProductSchema } from "@/modules/products/product.schema";
import { updateProduct } from "@/modules/products/product.service";

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/products/[id]">
) {
  const auth = await requireRole(["admin", "warehouse"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const input = updateProductSchema.parse(body);
    const product = await updateProduct(id, input);

    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error);
  }
}
