import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { addLeadNoteSchema } from "@/modules/crm/crm.schema";
import { addLeadNote } from "@/modules/crm/crm.service";

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/crm/leads/[id]/notes">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const { text } = addLeadNoteSchema.parse(body);
    const lead = await addLeadNote(id, text, auth.user.id);
    revalidatePath("/crm");
    revalidatePath(`/crm/${id}`);

    return NextResponse.json({ lead }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
