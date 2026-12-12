import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { createLeaveSchema } from "@/modules/employees/employee.schema";
import {
  createLeaveRequest,
  listLeaveRequests,
} from "@/modules/employees/leave.service";

export async function GET() {
  await connection();

  try {
    const leaves = await listLeaveRequests();
    return NextResponse.json({ leaves });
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
    const input = createLeaveSchema.parse(body);
    const leave = await createLeaveRequest(input, auth.user.id, auth.user.role);
    return NextResponse.json({ leave }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
