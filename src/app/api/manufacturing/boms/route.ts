import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { createBomSchema } from "@/modules/manufacturing/manufacturing.schema";
import { createBom, listBoms } from "@/modules/manufacturing/manufacturing.service";

export async function GET() {
  await connection();

  try {
    const boms = await listBoms();
    return NextResponse.json({ boms });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "warehouse"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createBomSchema.parse(body);
    const bom = await createBom(input, auth.user.id);
    return NextResponse.json({ bom }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
