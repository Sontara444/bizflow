import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import {
  createStudioAutomationSchema,
  createStudioFieldSchema,
} from "@/modules/studio/studio.schema";
import {
  createStudioAutomation,
  createStudioField,
  listStudioWorkspace,
} from "@/modules/studio/studio.service";

export async function GET() {
  await connection();

  try {
    const data = await listStudioWorkspace();
    return NextResponse.json(data);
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

    if (body && typeof body === "object" && body.kind === "automation") {
      const input = createStudioAutomationSchema.parse(body);
      const automation = await createStudioAutomation(input, auth.user.id);
      return NextResponse.json({ automation }, { status: 201 });
    }

    const input = createStudioFieldSchema.parse(body);
    const field = await createStudioField(input, auth.user.id);
    return NextResponse.json({ field }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
