import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { createTimesheetSchema } from "@/modules/timesheets/timesheet.schema";
import {
  createTimesheet,
  listTimesheets,
} from "@/modules/timesheets/timesheet.service";

export async function GET() {
  await connection();

  try {
    const entries = await listTimesheets();
    return NextResponse.json({ entries });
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
    const input = createTimesheetSchema.parse(body);
    const entry = await createTimesheet(input, auth.user.id);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
