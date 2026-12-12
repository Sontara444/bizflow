import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import {
  createShiftSchema,
  publishDraftsSchema,
} from "@/modules/planning/planning.schema";
import {
  createShift,
  listShifts,
  publishAllDraftShifts,
} from "@/modules/planning/planning.service";

export async function GET() {
  await connection();

  try {
    const shifts = await listShifts();
    return NextResponse.json({ shifts });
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
    const input = createShiftSchema.parse(body);
    const shift = await createShift(input, auth.user.id);
    return NextResponse.json({ shift }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    publishDraftsSchema.parse(body);
    const publishedCount = await publishAllDraftShifts();
    const shifts = await listShifts();
    return NextResponse.json({ publishedCount, shifts });
  } catch (error) {
    return handleApiError(error);
  }
}
