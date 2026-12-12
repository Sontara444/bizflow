import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { createAccountSchema } from "@/modules/accounting/accounting.schema";
import {
  createAccount,
  listAccounts,
} from "@/modules/accounting/accounting.service";

export async function GET() {
  await connection();

  try {
    const accounts = await listAccounts();
    return NextResponse.json({ accounts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "accountant"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createAccountSchema.parse(body);
    const account = await createAccount(input);
    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
