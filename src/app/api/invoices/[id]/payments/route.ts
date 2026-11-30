import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { recordPaymentSchema } from "@/modules/invoices/invoice.schema";
import { recordPayment } from "@/modules/invoices/invoice.service";

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/invoices/[id]/payments">
) {
  const auth = await requireRole(["admin", "accountant"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const input = recordPaymentSchema.parse(body);
    const invoice = await recordPayment(id, input, auth.user.id);

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
