import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { updateLeadNoteSchema } from "@/modules/crm/crm.schema";
import { deleteLeadNote, updateLeadNote } from "@/modules/crm/crm.service";

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/crm/leads/[id]/notes/[noteId]">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id, noteId } = await ctx.params;
    const body = await request.json();
    const { text } = updateLeadNoteSchema.parse(body);
    const lead = await updateLeadNote(id, noteId, text);

    revalidatePath("/crm");
    revalidatePath(`/crm/${id}`);
    return NextResponse.json({ lead });
  } catch (error) {
    return handleApiError(error);
  }
}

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

    revalidatePath("/crm");
    revalidatePath(`/crm/${id}`);
    return NextResponse.json({ lead });
  } catch (error) {
    return handleApiError(error);
  }
}
