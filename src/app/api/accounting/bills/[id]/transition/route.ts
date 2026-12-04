import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { billTransitionSchema } from "@/modules/accounting/accounting.schema";
import { transitionVendorBill } from "@/modules/accounting/accounting.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin", "accountant"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const input = billTransitionSchema.parse(body);
    const result = await transitionVendorBill(id, input, auth.user.id);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
