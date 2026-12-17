import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { setSessionCookie } from "@/lib/session";
import { registerSchema } from "@/modules/employees/employee.schema";
import { registerAccount } from "@/modules/employees/employee.service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const input = registerSchema.parse(body);
    const { user, company } = await registerAccount(input);

    await setSessionCookie({
      employeeId: user.id,
      email: user.email,
      role: user.role,
    });

    return NextResponse.json({ user, company }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
