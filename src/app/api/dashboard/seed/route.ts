import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import {
  getDashboardSummary,
  seedSampleWorkspaceData,
} from "@/modules/dashboard/dashboard.service";

export async function POST() {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    await seedSampleWorkspaceData(auth.user.id);
    const summary = await getDashboardSummary();
    return NextResponse.json({ ok: true, summary }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
