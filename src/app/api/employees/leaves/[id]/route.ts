import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth, requireRole } from "@/lib/auth";
import { reviewLeaveSchema } from "@/modules/employees/employee.schema";
import {
  deleteLeaveRequest,
  reviewLeaveRequest,
} from "@/modules/employees/leave.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const { action } = reviewLeaveSchema.parse(body);
    const leave = await reviewLeaveRequest(id, action, auth.user.id);
    return NextResponse.json({ leave });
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
    await deleteLeaveRequest(id, auth.user.id, auth.user.role);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
