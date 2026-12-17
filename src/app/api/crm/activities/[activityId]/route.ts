import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { updateActivitySchema } from "@/modules/crm/crm.schema";
import { deleteActivity, updateActivity } from "@/modules/crm/crm.service";

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/crm/activities/[activityId]">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { activityId } = await ctx.params;
    const body = await request.json();
    const input = updateActivitySchema.parse(body);
    const activity = await updateActivity(activityId, input);

    revalidatePath("/crm");
    revalidatePath(`/crm/${activity.leadId}`);
    return NextResponse.json({ activity });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/crm/activities/[activityId]">
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { activityId } = await ctx.params;
    const { leadId } = await deleteActivity(activityId);

    revalidatePath("/crm");
    revalidatePath(`/crm/${leadId}`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
