import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { manufacturingTransitionSchema } from "@/modules/manufacturing/manufacturing.schema";
import { transitionManufacturingOrder } from "@/modules/manufacturing/manufacturing.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin", "warehouse"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const { action } = manufacturingTransitionSchema.parse(body);
    const order = await transitionManufacturingOrder(id, action, auth.user.id);
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}
