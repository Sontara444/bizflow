import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth, requireRole } from "@/lib/auth";
import { createEmployeeSchema } from "@/modules/employees/employee.schema";
import {
  createEmployee,
  listEmployees,
} from "@/modules/employees/employee.service";
import {
  EMPLOYEE_ROLES,
  type EmployeeRole,
} from "@/modules/employees/employee.types";

export async function GET(request: NextRequest) {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const search = request.nextUrl.searchParams.get("search") ?? undefined;
    const roleParam = request.nextUrl.searchParams.get("role");
    const role: EmployeeRole | "all" =
      roleParam && (EMPLOYEE_ROLES as readonly string[]).includes(roleParam)
        ? (roleParam as EmployeeRole)
        : "all";

    const employees = await listEmployees({ search, role });
    return NextResponse.json({ employees });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createEmployeeSchema.parse(body);
    const employee = await createEmployee(input);

    return NextResponse.json({ employee }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
