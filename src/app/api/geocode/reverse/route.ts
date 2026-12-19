import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`geocode:${ip}`, 20, 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { success: false, error: "Rate limit exceeded" },
      { status: 429 }
    );
  }

  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lon = Number(req.nextUrl.searchParams.get("lon"));

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return NextResponse.json(
      { success: false, error: "Invalid coordinates" },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lon)}`,
      {
        headers: {
          "User-Agent": "Everything2U-Storefront/1.0",
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );

    if (!upstream.ok) {
      return NextResponse.json(
        { success: false, error: "Geocoding lookup failed" },
        { status: 502 }
      );
    }

    const data = await upstream.json();
    const addr = data?.address ?? {};
    const area =
      addr.suburb ||
      addr.neighbourhood ||
      addr.road ||
      addr.city ||
      addr.town ||
      "";
    const pincode = String(addr.postcode || "")
      .replace(/\D/g, "")
      .slice(0, 6);

    return NextResponse.json({ success: true, area, pincode });
  } catch {
    return NextResponse.json(
      { success: false, error: "Geocoding service unreachable" },
      { status: 502 }
    );
  }
}
