import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { setSessionCookie } from "@/lib/session";
import { loginSchema } from "@/modules/employees/employee.schema";
import { authenticateEmployee } from "@/modules/employees/employee.service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = loginSchema.parse(body);
    const user = await authenticateEmployee(email, password);

    await setSessionCookie({
      employeeId: user.id,
      email: user.email,
      role: user.role,
    });

    return NextResponse.json({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
