import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { createProjectSchema } from "@/modules/projects/project.schema";
import {
  createProject,
  listProjects,
  listTasks,
} from "@/modules/projects/project.service";

export async function GET() {
  await connection();

  try {
    const [projects, tasks] = await Promise.all([
      listProjects(),
      listTasks(),
    ]);
    return NextResponse.json({ projects, tasks });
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
    const input = createProjectSchema.parse(body);
    const project = await createProject(input, auth.user.id);
    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
