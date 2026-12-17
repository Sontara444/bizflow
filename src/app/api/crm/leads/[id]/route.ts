import { revalidatePath } from "next/cache";
import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { updateLeadSchema } from "@/modules/crm/crm.schema";
import {
  deleteLead,
  getLeadById,
  updateLead,
} from "@/modules/crm/crm.service";

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/crm/leads/[id]">
) {
  await connection();

  try {
    const { id } = await ctx.params;
    const lead = await getLeadById(id);
    return NextResponse.json(
      { lead },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/crm/leads/[id]">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const input = updateLeadSchema.parse(body);
    const result = await updateLead(id, input, auth.user.id);
    revalidatePath("/crm");
    revalidatePath(`/crm/${id}`);

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/crm/leads/[id]">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    await deleteLead(id);
    revalidatePath("/crm");
    revalidatePath(`/crm/${id}`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
