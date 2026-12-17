import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { convertLeadToCustomer } from "@/modules/crm/crm.service";

export async function POST(
  _request: NextRequest,
  ctx: RouteContext<"/api/crm/leads/[id]/convert">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    const result = await convertLeadToCustomer(id, auth.user.id);
    revalidatePath("/crm");
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
