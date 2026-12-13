import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { updateStudioItemSchema } from "@/modules/studio/studio.schema";
import {
  deleteStudioItem,
  updateStudioItem,
} from "@/modules/studio/studio.service";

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
    const input = updateStudioItemSchema.parse(body);
    const updated = await updateStudioItem(id, input, auth.user.id);
    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const kind = url.searchParams.get("kind") === "automation" ? "automation" : "field";
    await deleteStudioItem(id, kind);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
