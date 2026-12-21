import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminErrorResponse, requireStaffSession } from "@/lib/admin-auth";
import { updateStoreSettings } from "@/lib/admin-repository";

export const dynamic = "force-dynamic";

const UpdateSettingsSchema = z.object({
  businessName: z.string().trim().min(2).max(80),
  tagline: z.string().trim().min(2).max(200),
  phone: z.string().trim().min(8).max(20),
  whatsappNumber: z.string().trim().min(10).max(16),
  upiId: z.string().trim().min(3).max(80).includes("@", {
    message: "Enter a valid UPI ID (e.g. name@bank)",
  }),
  address: z.string().trim().min(3).max(200),
  areaLabel: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(60),
  expressMinutes: z.number().int().min(5).max(240),
  deliveryFee: z.number().int().min(0).max(500),
  freeDeliveryAbove: z.number().int().min(0).max(10000),
  minOrderAmount: z.number().int().min(0).max(5000),
  serviceablePincodes: z
    .array(z.string().trim().regex(/^\d{6}$/, "Each pincode must be 6 digits"))
    .min(1, "At least one 6-digit pincode is required"),
  supportsKhata: z.boolean(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: { slug: string } }
) {
  const unauth = requireStaffSession(context.params.slug);
  if (unauth) return unauth;

  try {
    const body = await req.json();
    const parsed = UpdateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid store settings",
        },
        { status: 400 }
      );
    }

    const tenant = await updateStoreSettings(context.params.slug, parsed.data);
    return NextResponse.json({ success: true, tenant });
  } catch (err) {
    return adminErrorResponse(err, "Failed to update store settings");
  }
}
