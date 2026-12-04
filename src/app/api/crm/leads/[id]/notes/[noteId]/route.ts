import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { deleteLeadNote } from "@/modules/crm/crm.service";

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/crm/leads/[id]/notes/[noteId]">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id, noteId } = await ctx.params;
    const lead = await deleteLeadNote(id, noteId);
    return NextResponse.json({ lead });
  } catch (error) {
    return handleApiError(error);
  }
}
