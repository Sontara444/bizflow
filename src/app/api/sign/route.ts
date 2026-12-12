import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { createSignatureRequestSchema } from "@/modules/sign/sign.schema";
import {
  createSignatureRequest,
  listSignatureRequests,
} from "@/modules/sign/sign.service";

export async function GET() {
  await connection();

  try {
    const requests = await listSignatureRequests();
    return NextResponse.json({ requests });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createSignatureRequestSchema.parse(body);
    const sigRequest = await createSignatureRequest(
      input,
      auth.user.id,
      auth.user.name
    );
    return NextResponse.json({ request: sigRequest }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
