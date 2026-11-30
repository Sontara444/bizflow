import { connection } from "next/server";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";

export async function GET() {
  await connection();

  try {
    const mongooseInstance = await connectToDatabase();
    await mongooseInstance.connection.db?.admin().ping();

    return NextResponse.json({
      status: "ok",
      database: "connected",
      dbName: mongooseInstance.connection.name,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown database error";

    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        message,
      },
      { status: 500 }
    );
  }
}
