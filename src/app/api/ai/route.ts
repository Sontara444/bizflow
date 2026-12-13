import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import {
  aiExportActionSchema,
  askAiCopilotSchema,
} from "@/modules/ai/ai.schema";
import {
  askAiCopilot,
  executeAiExportAction,
  getAiWorkspaceData,
} from "@/modules/ai/ai.service";

export async function GET() {
  await connection();

  try {
    const data = await getAiWorkspaceData();
    return NextResponse.json(data);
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

    if (body && typeof body === "object" && "action" in body) {
      const actionInput = aiExportActionSchema.parse(body);
      const result = await executeAiExportAction(actionInput, auth.user.id);
      return NextResponse.json({ exported: result }, { status: 201 });
    }

    const input = askAiCopilotSchema.parse(body);
    const result = await askAiCopilot(input, auth.user.id);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
