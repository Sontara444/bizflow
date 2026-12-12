import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { createArticleSchema } from "@/modules/knowledge/knowledge.schema";
import {
  createArticle,
  listArticles,
} from "@/modules/knowledge/knowledge.service";

export async function GET() {
  await connection();

  try {
    const articles = await listArticles();
    return NextResponse.json({ articles });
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
    const input = createArticleSchema.parse(body);
    const article = await createArticle(input, auth.user.id);
    return NextResponse.json({ article }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
