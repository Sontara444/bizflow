import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { createVendorSchema } from "@/modules/purchase/purchase.schema";
import { createVendor, listVendors } from "@/modules/purchase/purchase.service";

export async function GET() {
  await connection();

  try {
    const vendors = await listVendors();
    return NextResponse.json({ vendors });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "warehouse", "accountant"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createVendorSchema.parse(body);
    const vendor = await createVendor(input, auth.user.id);
    return NextResponse.json({ vendor }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
