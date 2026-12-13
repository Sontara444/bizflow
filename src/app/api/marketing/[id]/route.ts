import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import {
  recordEngagementSchema,
  updateCampaignSchema,
} from "@/modules/marketing/marketing.schema";
import {
  deleteCampaign,
  recordCampaignEngagement,
  updateCampaign,
} from "@/modules/marketing/marketing.service";

export async function PATCH(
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

    if (body && typeof body === "object" && "event" in body) {
      const { event } = recordEngagementSchema.parse(body);
      const campaign = await recordCampaignEngagement(id, event);
      return NextResponse.json({ campaign });
    }

    const input = updateCampaignSchema.parse(body);
    const campaign = await updateCampaign(id, input);
    return NextResponse.json({ campaign });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    await deleteCampaign(id);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
