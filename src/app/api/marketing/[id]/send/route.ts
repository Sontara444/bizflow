import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { sendCampaign } from "@/modules/marketing/marketing.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    const campaign = await sendCampaign(id);
    return NextResponse.json({ campaign });
  } catch (error) {
    return handleApiError(error);
  }
}
