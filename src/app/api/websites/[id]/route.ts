import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { updateBuilderWebsiteSchema } from "@/modules/website-builder/builder-website.schema";
import {
  deleteBuilderWebsite,
  getBuilderWebsiteById,
  updateBuilderWebsite,
} from "@/modules/website-builder/builder-website.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await connection();

  try {
    const { id } = await context.params;
    const website = await getBuilderWebsiteById(id);
    return NextResponse.json({ website });
  } catch (error) {
    return handleApiError(error);
  }
}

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
    const input = updateBuilderWebsiteSchema.parse(body);
    const website = await updateBuilderWebsite(id, input);
    return NextResponse.json({ website });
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
    await deleteBuilderWebsite(id);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
