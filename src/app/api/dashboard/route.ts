import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { getDashboardSummary } from "@/modules/dashboard/dashboard.service";

export async function GET() {
  await connection();

  try {
    const summary = await getDashboardSummary();
    return NextResponse.json({ summary });
  } catch (error) {
    return handleApiError(error);
  }
}
