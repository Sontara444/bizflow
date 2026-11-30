import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getEmployeeById } from "@/modules/employees/employee.service";
import type {
  EmployeeDTO,
  EmployeeRole,
} from "@/modules/employees/employee.types";

/**
 * Data Access Layer helper: resolves the currently authenticated active employee.
 */
export async function getCurrentUser(): Promise<EmployeeDTO | null> {
  const session = await getSession();
  if (!session) {
    return null;
  }

  const employee = await getEmployeeById(session.employeeId);
  if (!employee || !employee.isActive) {
    return null;
  }

  return employee;
}

/**
 * Ensures a Route Handler request comes from an authenticated active employee.
 */
export async function requireAuth(): Promise<
  | { user: EmployeeDTO; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  return { user };
}

/**
 * Ensures the authenticated employee holds one of the allowed RBAC roles.
 */
export async function requireRole(
  allowedRoles: readonly EmployeeRole[]
): Promise<
  | { user: EmployeeDTO; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth;
  }

  if (!allowedRoles.includes(auth.user.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: "You do not have permission to perform this action." },
        { status: 403 }
      ),
    };
  }

  return { user: auth.user };
}
