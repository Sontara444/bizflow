import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth, requireRole } from "@/lib/auth";
import { createVendorBillSchema } from "@/modules/accounting/accounting.schema";
import {
  createVendorBill,
  listVendorBills,
} from "@/modules/accounting/accounting.service";

export async function GET() {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const vendorBills = await listVendorBills();
    return NextResponse.json({ vendorBills });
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
    const input = createVendorBillSchema.parse(body);
    const vendorBill = await createVendorBill(input, auth.user.id);
    return NextResponse.json({ vendorBill }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
