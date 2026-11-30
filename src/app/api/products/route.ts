import { connection, NextResponse, type NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { requireAuth, requireRole } from "@/lib/auth";
import { createProductSchema } from "@/modules/products/product.schema";
import { createProduct, listProducts } from "@/modules/products/product.service";

export async function GET(request: NextRequest) {
  await connection();

  const auth = await requireAuth();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const search = request.nextUrl.searchParams.get("search") ?? undefined;
    const category = request.nextUrl.searchParams.get("category") ?? undefined;
    const activeOnly =
      request.nextUrl.searchParams.get("activeOnly") === "true";
    const lowStockOnly =
      request.nextUrl.searchParams.get("lowStockOnly") === "true";

    const products = await listProducts({
      search,
      category,
      activeOnly,
      lowStockOnly,
    });

    return NextResponse.json({ products });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin", "warehouse"]);
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json();
    const input = createProductSchema.parse(body);
    const product = await createProduct(input, auth.user.id);

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
