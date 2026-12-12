import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { updateSignatureRequestSchema } from "@/modules/sign/sign.schema";
import {
  deleteSignatureRequest,
  updateSignatureRequest,
} from "@/modules/sign/sign.service";

export async function PATCH(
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
    const input = updateSignatureRequestSchema.parse(body);
    const sigRequest = await updateSignatureRequest(id, input, auth.user.name);
    return NextResponse.json({ request: sigRequest });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    await deleteSignatureRequest(id);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
