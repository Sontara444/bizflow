import { revalidatePath } from "next/cache";
import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { createActivitySchema } from "@/modules/crm/crm.schema";
import {
  createActivity,
  getLeadById,
  listLeadActivities,
} from "@/modules/crm/crm.service";

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/crm/leads/[id]/activities">
) {
  await connection();

  try {
    const { id } = await ctx.params;
    await getLeadById(id);
    const activities = await listLeadActivities(id);
    return NextResponse.json(
      { activities },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/crm/leads/[id]/activities">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const input = createActivitySchema.parse(body);
    const activity = await createActivity(id, input, auth.user.id);

    revalidatePath("/crm");
    revalidatePath(`/crm/${id}`);
    return NextResponse.json({ activity }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
