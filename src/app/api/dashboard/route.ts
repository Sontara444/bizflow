import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { getDashboardSummary } from "@/modules/dashboard/dashboard.service";

export async function GET() {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const summary = await getDashboardSummary();
    return NextResponse.json({ summary });
  } catch (error) {
    return handleApiError(error);
  }
}
