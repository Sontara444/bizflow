import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { addTicketCommentSchema } from "@/modules/helpdesk/helpdesk.schema";
import { addTicketComment } from "@/modules/helpdesk/helpdesk.service";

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
    const input = addTicketCommentSchema.parse(body);
    const ticket = await addTicketComment(id, input, auth.user.id);
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
