import { revalidatePath } from "next/cache";
import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import {
  createLeadSchema,
  parseLeadListQueryParams,
} from "@/modules/crm/crm.schema";
import { createLead, listLeads } from "@/modules/crm/crm.service";

export async function GET(request: NextRequest) {
  await connection();

  try {
    const query = parseLeadListQueryParams(request.nextUrl.searchParams);
    const leads = await listLeads({
      search: query.search,
      stages: query.stages,
      priorities: query.priorities,
      assignedToId: query.assignedToId,
      customerId: query.customerId,
      closingFrom: query.closingFrom,
      closingTo: query.closingTo,
      minRevenueCents: query.minRevenueCents,
      maxRevenueCents: query.maxRevenueCents,
      minProbability: query.minProbability,
      maxProbability: query.maxProbability,
      activityStatus: query.activityStatus,
      sortBy: query.sortBy,
    });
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
