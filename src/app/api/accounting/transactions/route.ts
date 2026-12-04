import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { createBankTransactionSchema } from "@/modules/accounting/accounting.schema";
import { createBankTransaction } from "@/modules/accounting/accounting.service";

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "accountant"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createBankTransactionSchema.parse(body);
    const transaction = await createBankTransaction(input, auth.user.id);
    return NextResponse.json({ transaction }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
