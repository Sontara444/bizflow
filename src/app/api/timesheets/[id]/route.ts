import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { updateTimesheetSchema } from "@/modules/timesheets/timesheet.schema";
import {
  deleteTimesheet,
  updateTimesheet,
} from "@/modules/timesheets/timesheet.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const input = updateTimesheetSchema.parse(body);

    if (
      input.status === "approved" &&
      auth.user.role !== "admin" &&
      auth.user.role !== "accountant"
    ) {
      return NextResponse.json(
        { error: "Only admins or accountants can approve timesheets" },
        { status: 403 }
      );
    }

    const entry = await updateTimesheet(id, input);
    return NextResponse.json({ entry });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    await deleteTimesheet(id);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
