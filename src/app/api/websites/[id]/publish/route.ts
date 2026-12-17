import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { publishBuilderWebsiteSchema } from "@/modules/website-builder/builder-website.schema";
import { transitionBuilderWebsitePublish } from "@/modules/website-builder/builder-website.service";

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
    const { action } = publishBuilderWebsiteSchema.parse(body);
    const website = await transitionBuilderWebsitePublish(id, action);
    return NextResponse.json({ website });
  } catch (error) {
    return handleApiError(error);
  }
}
