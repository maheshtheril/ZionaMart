import { NextRequest, NextResponse } from "next/server";
import { adminErrorResponse, requireStaffSession } from "@/lib/admin-auth";
import {
  detectImageMimeFromBytes,
  MAX_PRODUCT_IMAGE_BYTES,
} from "@/lib/image-validation";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: { slug: string } }
) {
  const unauth = requireStaffSession(context.params.slug);
  if (unauth) return unauth;

  try {
    const tenant = await prisma.storeTenant.findUnique({
      where: { slug: context.params.slug },
      select: { id: true, isActive: true },
    });
    if (!tenant || !tenant.isActive) {
      return NextResponse.json(
        { success: false, error: "Store not found" },
        { status: 404 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "Image file is required" },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_PRODUCT_IMAGE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: "Image must be under 512 KB after compression.",
        },
        { status: 400 }
      );
    }

    const arrayBuf = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuf);
    const detectedMime = detectImageMimeFromBytes(bytes);
    if (!detectedMime) {
      return NextResponse.json(
        {
          success: false,
          error: "Unsupported image format. Use WebP, JPEG, or PNG.",
        },
        { status: 400 }
      );
    }

    const created = await prisma.productImage.create({
      data: {
        tenantId: tenant.id,
        mimeType: detectedMime,
        data: Buffer.from(bytes),
        sizeBytes: bytes.byteLength,
      },
      select: { id: true, mimeType: true, sizeBytes: true },
    });

    return NextResponse.json(
      {
        success: true,
        imageId: created.id,
        url: `/api/media/${created.id}`,
        sizeBytes: created.sizeBytes,
      },
      { status: 201 }
    );
  } catch (err) {
    return adminErrorResponse(err, "Failed to upload product image");
  }
}
