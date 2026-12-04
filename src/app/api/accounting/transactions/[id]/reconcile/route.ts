import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { reconcileBankTransactionSchema } from "@/modules/accounting/accounting.schema";
import { toggleReconcileBankTransaction } from "@/modules/accounting/accounting.service";

export async function PATCH(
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
    const input = reconcileBankTransactionSchema.parse(body);
    const transaction = await toggleReconcileBankTransaction(
      id,
      input.reconciled
    );
    return NextResponse.json({ transaction });
  } catch (error) {
    return handleApiError(error);
  }
}
