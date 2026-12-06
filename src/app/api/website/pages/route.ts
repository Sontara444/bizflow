import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth, requireRole } from "@/lib/auth";
import { createWebsitePageSchema } from "@/modules/website/website.schema";
import {
  createWebsitePage,
  listWebsitePages,
} from "@/modules/website/website.service";

export async function GET(request: Request) {
  await connection();

  const { searchParams } = new URL(request.url);
  const publicOnly = searchParams.get("public") === "1";

  try {
    if (publicOnly) {
      const pages = await listWebsitePages({ publishedOnly: true });
      return NextResponse.json({ pages });
    }

    const auth = await requireAuth();
    if (auth.errorResponse) {
      return auth.errorResponse;
    }

    const pages = await listWebsitePages({
      ensureDefaultsForEmployeeId: auth.user.id,
    });
    return NextResponse.json({ pages });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createWebsitePageSchema.parse(body);
    const page = await createWebsitePage(input, auth.user.id);
    return NextResponse.json({ page }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
