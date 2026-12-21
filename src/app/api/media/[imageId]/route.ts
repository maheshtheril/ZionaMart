import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: { imageId: string } }
) {
  const imageId = context.params.imageId?.trim();
  if (!imageId || !/^[a-zA-Z0-9_-]{8,64}$/.test(imageId)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const image = await prisma.productImage.findUnique({
    where: { id: imageId },
    select: { mimeType: true, data: true },
  });

  if (!image) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(new Uint8Array(image.data), {
    status: 200,
    headers: {
      "Content-Type": image.mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
