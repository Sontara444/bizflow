import { revalidatePath } from "next/cache";
import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { createCustomerSchema } from "@/modules/crm/crm.schema";
import {
  createCustomer,
  listCustomers,
  type CustomerSortOption,
} from "@/modules/crm/crm.service";
import {
  CUSTOMER_TYPES,
  type CustomerType,
} from "@/modules/crm/crm.types";

const SORT_OPTIONS: readonly CustomerSortOption[] = [
  "created_desc",
  "created_asc",
  "name_asc",
  "name_desc",
];

export async function GET(request: NextRequest) {
  await connection();

  try {
    const search = request.nextUrl.searchParams.get("search") ?? undefined;
    const typeParam = request.nextUrl.searchParams.get("customerType");
    const customerType: CustomerType | "all" =
      typeParam && (CUSTOMER_TYPES as readonly string[]).includes(typeParam)
        ? (typeParam as CustomerType)
        : "all";

    const sortParam = request.nextUrl.searchParams.get("sortBy");
    const sortBy: CustomerSortOption =
      sortParam && (SORT_OPTIONS as readonly string[]).includes(sortParam)
        ? (sortParam as CustomerSortOption)
        : "created_desc";

    const customers = await listCustomers({ search, customerType, sortBy });
    return NextResponse.json(
      { customers },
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
    const input = createCustomerSchema.parse(body);
    const customer = await createCustomer(input, auth.user.id);

    revalidatePath("/crm");
    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
