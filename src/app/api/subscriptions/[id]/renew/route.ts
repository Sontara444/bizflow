import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { generateRenewalSchema } from "@/modules/subscriptions/subscription.schema";
import { generateRenewalInvoice } from "@/modules/subscriptions/subscription.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin", "sales", "accountant"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const input = generateRenewalSchema.parse(body);
    const result = await generateRenewalInvoice(id, input, auth.user.id);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
