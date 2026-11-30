import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { hasAnyEmployees } from "@/modules/employees/employee.service";

export async function GET() {
  await connection();

  try {
    const hasUsers = await hasAnyEmployees();
    return NextResponse.json({ needsSetup: !hasUsers });
  } catch (error) {
    return handleApiError(error);
  }
}
