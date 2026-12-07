import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth } from "@/lib/auth";
import { createTicketSchema } from "@/modules/helpdesk/helpdesk.schema";
import { createTicket, listTickets } from "@/modules/helpdesk/helpdesk.service";

export async function GET() {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const tickets = await listTickets();
    return NextResponse.json({ tickets });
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
    const input = createTicketSchema.parse(body);
    const ticket = await createTicket(input, auth.user.id);
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
