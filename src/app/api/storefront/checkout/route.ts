import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { storefrontCheckoutSchema } from "@/modules/website/website.schema";
import { submitStorefrontCheckout } from "@/modules/website/website.service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const input = storefrontCheckoutSchema.parse(body);
    const result = await submitStorefrontCheckout(input);
    return NextResponse.json({ checkout: result }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
