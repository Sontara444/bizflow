import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { createDocumentSchema } from "@/modules/documents/document.schema";
import {
  createDocument,
  listDocuments,
} from "@/modules/documents/document.service";

export async function GET() {
  await connection();

  try {
    const documents = await listDocuments();
    return NextResponse.json({ documents });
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
    const input = createDocumentSchema.parse(body);
    const document = await createDocument(input, auth.user.id);
    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
