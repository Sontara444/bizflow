import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { closePosSessionSchema } from "@/modules/pos/pos.schema";
import { closePosSession } from "@/modules/pos/pos.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const input = closePosSessionSchema.parse(body);
    const session = await closePosSession(id, input);
    return NextResponse.json({ session });
  } catch (error) {
    return handleApiError(error);
  }
}
