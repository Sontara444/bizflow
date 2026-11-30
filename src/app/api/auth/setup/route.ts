import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { setSessionCookie } from "@/lib/session";
import { setupAdminSchema } from "@/modules/employees/employee.schema";
import { setupInitialAdmin } from "@/modules/employees/employee.service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const input = setupAdminSchema.parse(body);
    const user = await setupInitialAdmin(input);

    await setSessionCookie({
      employeeId: user.id,
      email: user.email,
      role: user.role,
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
