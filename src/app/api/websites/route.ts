import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { createBuilderWebsiteSchema } from "@/modules/website-builder/builder-website.schema";
import {
  createBuilderWebsite,
  listBuilderWebsites,
} from "@/modules/website-builder/builder-website.service";

export async function GET() {
  await connection();

  try {
    const websites = await listBuilderWebsites();
    return NextResponse.json({ websites });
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
    const input = createBuilderWebsiteSchema.parse(body);
    const website = await createBuilderWebsite(input, auth.user.id);
    return NextResponse.json({ website }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
