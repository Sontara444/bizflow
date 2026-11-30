import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { updateLeadSchema } from "@/modules/crm/crm.schema";
import { updateLead } from "@/modules/crm/crm.service";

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

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
