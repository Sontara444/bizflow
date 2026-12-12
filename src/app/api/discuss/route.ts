import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { createChannelSchema } from "@/modules/discuss/discuss.schema";
import {
  createChannel,
  listChannelMessages,
  listChannels,
} from "@/modules/discuss/discuss.service";

export async function GET(request: Request) {
  await connection();

  try {
    const url = new URL(request.url);
    const channelId = url.searchParams.get("channelId");
    const channels = await listChannels();
    const targetId = channelId || channels[0]?.id;
    const messages = targetId ? await listChannelMessages(targetId) : [];
    return NextResponse.json({ channels, messages, activeChannelId: targetId ?? null });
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
    const input = createChannelSchema.parse(body);
    const channel = await createChannel(input, auth.user.id);
    return NextResponse.json({ channel }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
