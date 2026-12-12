import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { createTaskSchema } from "@/modules/projects/project.schema";
import { createTask, listTasks } from "@/modules/projects/project.service";

export async function GET(request: Request) {
  await connection();

  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId") ?? undefined;
    const tasks = await listTasks(projectId);
    return NextResponse.json({ tasks });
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
    const input = createTaskSchema.parse(body);
    const task = await createTask(input, auth.user.id);
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
