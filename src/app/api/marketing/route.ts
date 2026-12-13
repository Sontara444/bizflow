import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { createCampaignSchema } from "@/modules/marketing/marketing.schema";
import {
  createCampaign,
  listCampaigns,
} from "@/modules/marketing/marketing.service";

export async function GET() {
  await connection();

  try {
    const data = await listCampaigns();
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createCampaignSchema.parse(body);
    const campaign = await createCampaign(input, auth.user.id);
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
