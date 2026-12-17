import { revalidatePath } from "next/cache";
import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { createLeadSchema } from "@/modules/crm/crm.schema";
import { createLead, listLeads } from "@/modules/crm/crm.service";
import { LEAD_STAGES, type LeadStage } from "@/modules/crm/crm.types";

export async function GET(request: NextRequest) {
  await connection();

  try {
    const search = request.nextUrl.searchParams.get("search") ?? undefined;
    const stageParam = request.nextUrl.searchParams.get("stage");
    const stage: LeadStage | "all" =
      stageParam && (LEAD_STAGES as readonly string[]).includes(stageParam)
        ? (stageParam as LeadStage)
        : "all";

    const leads = await listLeads({ search, stage });
    return NextResponse.json(
      { leads },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "sales"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createLeadSchema.parse(body);
    const lead = await createLead(input, auth.user.id);
    revalidatePath("/crm");

    return NextResponse.json({ lead }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
