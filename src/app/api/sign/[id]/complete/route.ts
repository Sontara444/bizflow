import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { completeSignatureSchema } from "@/modules/sign/sign.schema";
import { completeSignatureRequest } from "@/modules/sign/sign.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const input = completeSignatureSchema.parse(body);
    const sigRequest = await completeSignatureRequest(
      id,
      input,
      auth.user.name
    );
    return NextResponse.json({ request: sigRequest });
  } catch (error) {
    return handleApiError(error);
  }
}
