import { NextResponse } from "next/server";
import { getStaffSession } from "./auth";
import { AdminDomainError } from "./admin-repository";

export function requireStaffSession(slug: string): NextResponse | null {
  const staff = getStaffSession(slug);
  if (!staff) {
    return NextResponse.json(
      { success: false, error: "Staff authentication required" },
      { status: 401 }
    );
  }
  return null;
}

export function adminErrorResponse(err: unknown, fallbackMessage: string): NextResponse {
  if (err instanceof AdminDomainError) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: err.statusCode }
    );
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  return NextResponse.json({ success: false, error: message }, { status: 500 });
}
