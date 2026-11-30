import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ServiceError } from "@/lib/errors";

/**
 * Converts known Zod validation errors and domain ServiceErrors into structured JSON HTTP responses.
 */
export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return NextResponse.json(
      { error: firstIssue?.message ?? "Invalid request data." },
      { status: 400 }
    );
  }

  if (error instanceof ServiceError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode }
    );
  }

  console.error("Unhandled API error:", error);
  return NextResponse.json(
    { error: "An unexpected server error occurred." },
    { status: 500 }
  );
}
