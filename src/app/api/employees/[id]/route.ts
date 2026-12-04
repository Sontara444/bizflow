import { NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { updateEmployeeSchema } from "@/modules/employees/employee.schema";
import {
  deleteEmployee,
  updateEmployee,
} from "@/modules/employees/employee.service";

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/employees/[id]">
) {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const input = updateEmployeeSchema.parse(body);
    const employee = await updateEmployee(id, input);

    return NextResponse.json({ employee });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/employees/[id]">
) {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const { id } = await ctx.params;
    await deleteEmployee(id, auth.user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
