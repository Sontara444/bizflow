import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import {
  createMessageSchema,
  updateMessageSchema,
} from "@/modules/discuss/discuss.schema";
import {
  deleteChannelMessage,
  postChannelMessage,
  updateChannelMessage,
} from "@/modules/discuss/discuss.service";

export async function POST(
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
    const input = createMessageSchema.parse(body);
    const message = await postChannelMessage(channelId, input, auth.user.id);
    return NextResponse.json({ message }, { status: 201 });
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
    const input = updateMessageSchema.parse(body);
    const message = await updateChannelMessage(channelId, input);
    return NextResponse.json({ message });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ channelId: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { channelId } = await context.params;
    const url = new URL(request.url);
    const messageId = url.searchParams.get("messageId") ?? "";
    await deleteChannelMessage(channelId, messageId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
