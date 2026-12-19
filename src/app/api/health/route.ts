import { NextResponse } from "next/server";
import { isDatabaseConfigured, prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (isDatabaseConfigured()) {
      await prisma.$queryRaw`SELECT 1`;
    } else if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { ok: false, error: "DATABASE_URL not configured" },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      database: isDatabaseConfigured() ? "connected" : "local-fallback",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Database connectivity check failed" },
      { status: 503 }
    );
  }
}
