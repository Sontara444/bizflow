import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { updateChannelSchema } from "@/modules/discuss/discuss.schema";
import {
  deleteChannel,
  listChannelMessages,
  updateChannel,
} from "@/modules/discuss/discuss.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ channelId: string }> }
) {
  await connection();

  try {
    const { channelId } = await context.params;
    const messages = await listChannelMessages(channelId);
    return NextResponse.json({ messages });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ channelId: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { channelId } = await context.params;
    const body = await request.json();
    const input = updateChannelSchema.parse(body);
    const channel = await updateChannel(channelId, input);
    return NextResponse.json({ channel });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ channelId: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { channelId } = await context.params;
    await deleteChannel(channelId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
