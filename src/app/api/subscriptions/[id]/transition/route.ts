import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { subscriptionTransitionSchema } from "@/modules/subscriptions/subscription.schema";
import { transitionSubscription } from "@/modules/subscriptions/subscription.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const { action } = subscriptionTransitionSchema.parse(body);
    const subscription = await transitionSubscription(id, action);
    return NextResponse.json({ subscription });
  } catch (error) {
    return handleApiError(error);
  }
}
