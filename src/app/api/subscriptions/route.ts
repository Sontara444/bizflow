import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { createSubscriptionSchema } from "@/modules/subscriptions/subscription.schema";
import {
  createSubscription,
  listSubscriptions,
} from "@/modules/subscriptions/subscription.service";

export async function GET() {
  await connection();

  try {
    const subscriptions = await listSubscriptions();
    return NextResponse.json({ subscriptions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createSubscriptionSchema.parse(body);
    const subscription = await createSubscription(input, auth.user.id);
    return NextResponse.json({ subscription }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
