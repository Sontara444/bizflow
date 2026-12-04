import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { updateVendorBillSchema } from "@/modules/accounting/accounting.schema";
import {
  deleteDraftVendorBill,
  updateDraftVendorBill,
} from "@/modules/accounting/accounting.service";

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
    const input = updateVendorBillSchema.parse(body);
    const vendorBill = await updateDraftVendorBill(id, input);
    return NextResponse.json({ vendorBill });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin", "accountant"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    await deleteDraftVendorBill(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
